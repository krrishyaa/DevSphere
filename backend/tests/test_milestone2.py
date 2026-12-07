from datetime import date, timedelta
from uuid import uuid4

import httpx
from pydantic import SecretStr

from app.api.assistant import get_ai_provider
from app.core.auth import UserIdentity, get_current_user
from app.core.config import Settings, get_settings
from app.integrations.ai import AIProviderError, GeminiProvider, MockAIProvider


def test_search_is_categorized_and_owner_scoped(client):
    project = client.post("/api/v1/projects", json={"name": "Searchable compiler", "description": "Tokenizer experiments"}).json()
    task = client.post("/api/v1/tasks", json={"title": "Searchable parser task", "description": "Build the parser", "project_id": project["id"]}).json()
    response = client.get("/api/v1/search", params={"q": "Searchable"})
    assert response.status_code == 200, response.text
    hits = [hit for group in response.json()["groups"] for hit in group["items"]]
    assert {hit["category"] for hit in hits} >= {"project", "task"}
    assert f"/projects/{project['id']}" in {hit["url"] for hit in hits}
    assert f"/tasks?task_id={task['id']}" in {hit["url"] for hit in hits}

    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.get("/api/v1/search", params={"q": "Searchable"}).json()["total"] == 0


def test_analytics_counts_real_records_and_project_filter(client):
    first = client.post("/api/v1/projects", json={"name": "Analytics one", "status": "active"}).json()
    client.post("/api/v1/projects", json={"name": "Analytics two", "status": "completed"})
    client.post("/api/v1/tasks", json={"title": "Done task", "project_id": first["id"], "status": "done", "priority": "high"})
    client.post("/api/v1/tasks", json={"title": "Blocked task", "project_id": first["id"], "status": "blocked", "priority": "critical", "due_date": (date.today() - timedelta(days=2)).isoformat()})
    response = client.get("/api/v1/analytics", params={"days": 7, "grain": "day"})
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["total_projects"] == 2
    assert data["active_projects"] == 1
    assert data["completed_projects"] == 1
    assert {item["name"]: item["progress_percent"] for item in data["current_project_progress"]} == {"Analytics one": 50, "Analytics two": 0}
    assert data["project_progress_distribution"]["26_50"] == 1
    assert data["project_progress_distribution"]["no_tasks"] == 1
    assert data["completed_tasks"] == 1
    assert data["blocked_tasks"] == 1
    assert data["overdue_tasks"] == 1
    assert data["total_activity"] >= 5
    assert len(data["completion_timeline"]) == 7
    filtered = client.get("/api/v1/analytics", params={"days": 7, "grain": "day", "project_id": first["id"]}).json()
    assert filtered["total_projects"] == 1
    assert filtered["total_tasks"] == 2
    assert filtered["completed_tasks"] == 1
    assert filtered["current_project_progress"][0]["progress_percent"] == 50
    assert client.get("/api/v1/analytics", params={"project_id": str(uuid4())}).status_code == 404


def test_project_activity_filter_and_exact_search_result_are_owner_scoped(client):
    project = client.post("/api/v1/projects", json={"name": "Timeline project"}).json()
    other = client.post("/api/v1/projects", json={"name": "Unrelated project"}).json()
    task = client.post("/api/v1/tasks", json={"title": "Timeline task", "project_id": project["id"]}).json()
    response = client.get("/api/v1/activity", params={"project_id": project["id"]})
    ids = {item["related_entity_id"] for item in response.json()["items"]}
    assert project["id"] in ids
    assert task["id"] in ids
    assert other["id"] not in ids
    target = next(item for item in response.json()["items"] if item["related_entity_id"] == task["id"])
    exact = client.get("/api/v1/activity", params={"activity_id": target["id"]})
    assert [item["id"] for item in exact.json()["items"]] == [target["id"]]

    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.get("/api/v1/activity", params={"activity_id": target["id"]}).status_code == 404
    assert client.get("/api/v1/activity", params={"project_id": project["id"]}).status_code == 404


def test_assistant_persists_scoped_conversation_and_suggestions_need_confirmation(client):
    provider = MockAIProvider("Grounded answer")
    settings = Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
        gemini_api_key=SecretStr("test-only-provider-key"),
    )
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_ai_provider] = lambda: provider
    project = client.post("/api/v1/projects", json={"name": "Assistant project", "description": "A private compiler"}).json()
    client.post("/api/v1/tasks", json={"title": "Finish tokenizer", "project_id": project["id"]})

    answer = client.post("/api/v1/assistant/chat", json={"project_id": project["id"], "message": "Summarize this project"})
    assert answer.status_code == 200, answer.text
    conversation_id = answer.json()["conversation_id"]
    detail = client.get(f"/api/v1/assistant/conversations/{conversation_id}")
    assert detail.status_code == 200
    assert [item["role"] for item in detail.json()["messages"]] == ["user", "assistant"]
    assert detail.json()["messages"][1]["content"] == "Grounded answer"

    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.get(f"/api/v1/assistant/conversations/{conversation_id}").status_code == 404


def test_assistant_suggestions_do_not_create_tasks_and_provider_errors_are_safe(client):
    project = client.post("/api/v1/projects", json={"name": "Suggestions project"}).json()
    provider = MockAIProvider('{"suggestions":[{"title":"Add parser tests","description":"Cover common syntax","priority":"high"}]}')
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", gemini_api_key=SecretStr("test-only-provider-key"))
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_ai_provider] = lambda: provider
    suggested = client.post("/api/v1/assistant/task-suggestions", json={"project_id": project["id"], "goal": "Make the parser reliable"})
    assert suggested.status_code == 200, suggested.text
    assert suggested.json()["ai_generated"] is True
    assert client.get("/api/v1/tasks", params={"project_id": project["id"]}).json() == []
    created = client.post("/api/v1/tasks", json={"project_id": project["id"], **suggested.json()["suggestions"][0]})
    assert created.status_code == 201
    assert created.json()["title"] == "Add parser tests"

    class BrokenProvider:
        def generate(self, *, system_instruction: str, contents: list[dict]) -> str:
            raise AIProviderError("Gemini could not be reached. Try again later.")

        def close(self) -> None:
            pass

    client.app.dependency_overrides[get_ai_provider] = lambda: BrokenProvider()
    failed = client.post("/api/v1/assistant/chat", json={"project_id": project["id"], "message": "Any risks?"})
    assert failed.status_code == 503
    assert "Gemini could not be reached" in failed.json()["detail"]


def test_unconfigured_assistant_reports_exact_setup_variable(client):
    project = client.post("/api/v1/projects", json={"name": "No AI project"}).json()
    response = client.post("/api/v1/assistant/chat", json={"project_id": project["id"], "message": "Summarize"})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_weekly_project_insight_uses_saved_records_and_is_owner_scoped(client):
    provider = MockAIProvider("This week's summary is based on recorded events.")
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", gemini_api_key=SecretStr("test-only-provider-key"))
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_ai_provider] = lambda: provider
    project = client.post("/api/v1/projects", json={"name": "Insight project", "status": "active"}).json()
    client.post("/api/v1/tasks", json={"title": "Incomplete work", "project_id": project["id"], "status": "blocked"})
    response = client.post("/api/v1/assistant/project-insights", json={"project_id": project["id"]})
    assert response.status_code == 200, response.text
    assert response.json()["ai_generated"] is True
    assert response.json()["blocked_tasks"] == 1
    assert response.json()["completed_tasks_this_week"] == 0
    assert response.json()["stalled"] is False
    assert "recorded events" in response.json()["analysis"]

    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.post("/api/v1/assistant/project-insights", json={"project_id": project["id"]}).status_code == 404


def test_gemini_client_keeps_api_key_in_header_and_redacts_provider_errors():
    seen = {}

    def respond(request: httpx.Request) -> httpx.Response:
        seen["header"] = request.headers.get("x-goog-api-key")
        seen["url"] = str(request.url)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Helpful answer"}]}}]})

    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", gemini_api_key=SecretStr("private-test-key"))
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        provider = GeminiProvider(settings, client)
        assert provider.generate(system_instruction="system", contents=[{"role": "user", "parts": [{"text": "hello"}]}]) == "Helpful answer"
    assert seen["header"] == "private-test-key"
    assert "private-test-key" not in seen["url"]

    with httpx.Client(transport=httpx.MockTransport(lambda _request: httpx.Response(403, text="private-test-key rejected"))) as client:
        provider = GeminiProvider(settings, client)
        try:
            provider.generate(system_instruction="system", contents=[{"role": "user", "parts": [{"text": "hello"}]}])
        except AIProviderError as error:
            assert "private-test-key" not in str(error)
        else:
            raise AssertionError("Expected a redacted provider error")


def test_assistant_applies_per_user_rate_limit(client):
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", gemini_api_key=SecretStr("test-only-provider-key"))
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_ai_provider] = lambda: MockAIProvider("Answer")
    project = client.post("/api/v1/projects", json={"name": "Rate limit project"}).json()
    for index in range(6):
        response = client.post("/api/v1/assistant/chat", json={"project_id": project["id"], "message": f"Question {index}"})
        assert response.status_code == 200, response.text
    limited = client.post("/api/v1/assistant/chat", json={"project_id": project["id"], "message": "One more"})
    assert limited.status_code == 429
    assert int(limited.headers["Retry-After"]) > 0


def test_notification_preferences_suppress_reminders_and_mark_all_read(client):
    client.put("/api/v1/me/preferences", json={"task_due_reminders": False})
    client.post("/api/v1/tasks", json={"title": "Muted expired task", "due_date": "2000-01-01"})
    page = client.get("/api/v1/notifications")
    assert page.status_code == 200
    assert page.json()["unread_count"] == 0
    assert client.put("/api/v1/me/preferences", json={"task_due_reminders": True}).status_code == 200
    page = client.get("/api/v1/notifications").json()
    assert page["unread_count"] == 1
    assert client.post("/api/v1/notifications/read-all").json()["updated"] == 1
    assert client.get("/api/v1/notifications").json()["unread_count"] == 0


def test_recent_access_records_only_owned_project_and_task_views(client):
    project = client.post("/api/v1/projects", json={"name": "Recently opened"}).json()
    task = client.post("/api/v1/tasks", json={"title": "Recent task", "project_id": project["id"]}).json()
    assert client.get(f"/api/v1/projects/{project['id']}").status_code == 200
    assert client.get(f"/api/v1/tasks/{task['id']}").status_code == 200
    recent = client.get("/api/v1/recent-access")
    assert recent.status_code == 200
    assert {item["entity_id"] for item in recent.json()} == {project["id"], task["id"]}
    original_identity = client.identity
    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.get("/api/v1/recent-access").json() == []
    assert client.get(f"/api/v1/projects/{project['id']}").status_code == 404
    client.app.dependency_overrides[get_current_user] = lambda: original_identity
    assert client.delete(f"/api/v1/projects/{project['id']}").status_code == 204
    assert client.get("/api/v1/recent-access").json() == []


def test_project_completion_creates_deduplicated_notification(client):
    project = client.post("/api/v1/projects", json={"name": "Finished", "status": "active"}).json()
    updated = client.patch(f"/api/v1/projects/{project['id']}", json={"status": "completed"})
    assert updated.status_code == 200
    first = client.get("/api/v1/notifications").json()
    completion = [item for item in first["items"] if item["notification_type"] == "project_completed"]
    assert len(completion) == 1
    assert client.get("/api/v1/notifications").json()["unread_count"] == first["unread_count"]
