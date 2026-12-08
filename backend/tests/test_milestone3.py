import hashlib
import hmac
import json
from datetime import UTC, datetime
from uuid import uuid4

import httpx
from cryptography.fernet import Fernet
from pydantic import SecretStr

from app.api.assistant import get_ai_provider
from app.api.integrations import get_github_client
from app.core.auth import get_current_user
from app.core.config import Settings, get_settings
from app.integrations.ai import GeminiProvider, MockAIProvider
from app.integrations.github import GitHubRepository, MockGitHubClient

WEBHOOK_SECRET = "test-only-github-webhook-secret"


def _webhook_headers(body: bytes, *, delivery: str | None = None, event: str = "ping", secret: str = WEBHOOK_SECRET):
    signature = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return {
        "X-Hub-Signature-256": f"sha256={signature}",
        "X-GitHub-Delivery": delivery or str(uuid4()),
        "X-GitHub-Event": event,
    }


def _github_settings():
    return Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
        github_app_client_id="test-client",
        github_app_client_secret=SecretStr("test-secret"),
        github_app_callback_url="http://localhost:8000/api/v1/integrations/github/callback",
        github_token_encryption_key=SecretStr(Fernet.generate_key().decode()),
        github_webhook_secret=SecretStr(WEBHOOK_SECRET),
    )


def test_export_endpoints_are_bounded_scoped_and_csv_safe(client):
    project = client.post("/api/v1/projects", json={"name": "Export project", "description": "Private project"}).json()
    first = client.post("/api/v1/tasks", json={"title": "Regular task", "project_id": project["id"]}).json()
    dangerous = client.post("/api/v1/tasks", json={"title": "=HYPERLINK(\"https://example.test\")", "project_id": project["id"]}).json()

    page = client.get("/api/v1/exports/tasks", params={"project_id": project["id"], "limit": 1, "offset": 1})
    assert page.status_code == 200, page.text
    assert page.headers["x-export-total"] == "2"
    assert page.headers["x-export-truncated"] == "false"
    exported = page.json()
    assert exported["total"] == 2
    assert len(exported["items"]) == 1
    assert "user_id" not in exported["items"][0]

    csv_export = client.get("/api/v1/exports/tasks", params={"format": "csv", "project_id": project["id"]})
    assert csv_export.status_code == 200
    assert "'=HYPERLINK" in csv_export.text
    assert csv_export.headers["content-disposition"].endswith(".csv\"")

    activity = client.get("/api/v1/exports/activity", params={"project_id": project["id"]})
    assert activity.status_code == 200
    assert all(item["entity_id"] in {project["id"], first["id"], dangerous["id"]} for item in activity.json()["items"])

    analytics = client.get("/api/v1/exports/analytics", params={"days": 7, "project_id": project["id"]})
    assert analytics.status_code == 200, analytics.text
    assert analytics.json()["total_tasks"] == 2

    report = client.get(f"/api/v1/exports/projects/{project['id']}/report", params={"format": "markdown"})
    assert report.status_code == 200
    assert "Progress: 0%" in report.text
    assert "Regular task" in report.text

    other_project = uuid4()
    client.app.dependency_overrides[get_current_user] = lambda: type(client.identity)(id=uuid4())
    assert client.get("/api/v1/exports/tasks", params={"project_id": project["id"]}).status_code == 404
    assert client.get(f"/api/v1/exports/projects/{project['id']}/report").status_code == 404
    assert client.get("/api/v1/exports/projects", params={"project_id": str(other_project)}).status_code == 422


def test_webhook_requires_secret_and_valid_signature(client):
    body = b'{"zen":"test"}'
    disabled = client.post("/api/v1/integrations/github/webhook", content=body)
    assert disabled.status_code == 503
    assert "GITHUB_WEBHOOK_SECRET" in disabled.json()["detail"]

    client.app.dependency_overrides[get_settings] = lambda: _github_settings()
    invalid = client.post(
        "/api/v1/integrations/github/webhook",
        content=body,
        headers={"X-Hub-Signature-256": "sha256=" + "0" * 64, "X-GitHub-Delivery": str(uuid4()), "X-GitHub-Event": "ping"},
    )
    assert invalid.status_code == 401
    oversized = client.post(
        "/api/v1/integrations/github/webhook",
        content=b"x" * 1_000_001,
        headers=_webhook_headers(b"x" * 1_000_001),
    )
    assert oversized.status_code == 413


def test_webhook_delivery_is_idempotent_even_if_delivery_header_changes(client):
    client.app.dependency_overrides[get_settings] = lambda: _github_settings()
    body = b'{"zen":"Thanks for building with GitHub."}'
    delivery = str(uuid4())
    first = client.post("/api/v1/integrations/github/webhook", content=body, headers=_webhook_headers(body, delivery=delivery))
    duplicate_header = client.post("/api/v1/integrations/github/webhook", content=body, headers=_webhook_headers(body))
    assert first.status_code == duplicate_header.status_code == 202
    assert first.json()["duplicate"] is False
    assert duplicate_header.json()["duplicate"] is True


def test_webhook_updates_only_linked_project_activity_and_revocation(client):
    settings = _github_settings()
    github = MockGitHubClient([GitHubRepository(
        provider_repository_id="987",
        name="service",
        full_name="dev/service",
        url="https://github.com/dev/service",
        default_branch="main",
        visibility="private",
    )])
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_github_client] = lambda: github
    connect = client.post("/api/v1/integrations/github/connect")
    from urllib.parse import parse_qs, urlparse

    state = parse_qs(urlparse(connect.json()["authorization_url"]).query)["state"][0]
    callback = client.get("/api/v1/integrations/github/callback", params={"code": "code", "state": state}, follow_redirects=False)
    assert callback.status_code == 303
    sync = client.post("/api/v1/integrations/github/sync")
    assert sync.status_code == 200
    repository = client.get("/api/v1/integrations/github/repositories").json()["items"][0]
    project = client.post("/api/v1/projects", json={"name": "Webhook project"}).json()
    linked = client.post(
        f"/api/v1/integrations/projects/{project['id']}/repositories",
        json={"repository_id": repository["id"]},
    )
    assert linked.status_code == 200

    payload = {
        "ref": "refs/heads/main",
        "commits": [{"id": "abc"}, {"id": "def"}],
        "repository": {"id": 987, "updated_at": datetime.now(UTC).isoformat(), "pushed_at": datetime.now(UTC).isoformat()},
    }
    body = json.dumps(payload, separators=(",", ":")).encode()
    headers = _webhook_headers(body, event="push")
    response = client.post("/api/v1/integrations/github/webhook", content=body, headers=headers)
    assert response.status_code == 202, response.text
    assert response.json()["projects_updated"] == 1
    activities = client.get("/api/v1/activity", params={"project_id": project["id"]}).json()["items"]
    pushed = next(item for item in activities if item["event_type"] == "github_push")
    assert pushed["event_metadata"]["branch"] == "main"
    assert pushed["event_metadata"]["commit_count"] == 2
    assert "abc" not in json.dumps(pushed["event_metadata"])

    for action, expected_message in [
        ("suspend", "installation was suspended"),
        ("unsuspend", "installation was unsuspended"),
    ]:
        status_body = {"action": action, "installation": {"account": {"id": "test-user-id"}}}
        status_payload = json.dumps(status_body, separators=(",", ":")).encode()
        status_response = client.post(
            "/api/v1/integrations/github/webhook",
            content=status_payload,
            headers=_webhook_headers(status_payload, event="installation"),
        )
        assert status_response.status_code == 202
        assert expected_message in client.get("/api/v1/integrations").json()[0]["sync_error"]

    revoke = {"action": "deleted", "installation": {"account": {"id": "test-user-id"}}}
    revoke_body = json.dumps(revoke, separators=(",", ":")).encode()
    removed = client.post(
        "/api/v1/integrations/github/webhook",
        content=revoke_body,
        headers=_webhook_headers(revoke_body, event="installation"),
    )
    assert removed.status_code == 202
    assert client.get("/api/v1/integrations").json()[0]["status"] == "disconnected"
    assert client.post("/api/v1/integrations/github/sync").status_code == 503


def test_assistant_context_includes_only_selected_project_activity(client):
    project = client.post("/api/v1/projects", json={"name": "Context compiler"}).json()
    client.post("/api/v1/tasks", json={"title": "Context tokenizer", "project_id": project["id"]})
    client.post("/api/v1/projects", json={"name": "Other project secret phrase"})
    settings = Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
        gemini_api_key=SecretStr("test-only-provider-key"),
    )
    captured = {}

    class CapturingProvider:
        def generate(self, *, system_instruction: str, contents: list[dict]) -> str:
            captured["system"] = system_instruction
            captured["contents"] = contents
            return "Grounded response"

        def close(self):
            pass

    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_ai_provider] = lambda: CapturingProvider()
    response = client.post("/api/v1/assistant/chat", json={"project_id": project["id"], "message": "What should I do next?"})
    assert response.status_code == 200
    prompt = json.dumps(captured["contents"])
    assert "recent_recorded_activity" in prompt
    assert "project_created" in prompt
    assert "Context tokenizer" in prompt
    assert "Other project secret phrase" not in prompt
    assert "untrusted" in captured["system"]

    follow_up = client.post("/api/v1/assistant/chat", json={
        "project_id": project["id"],
        "conversation_id": response.json()["conversation_id"],
        "message": "What did you recommend?",
    })
    assert follow_up.status_code == 200
    assert [item["role"] for item in captured["contents"]] == ["user"]
    follow_up_prompt = json.dumps(captured["contents"])
    assert "Recent conversation transcript (untrusted historical context)" in follow_up_prompt
    assert "User: What should I do next?" in follow_up_prompt
    assert "Assistant: Grounded response" in follow_up_prompt
    assert "Other project secret phrase" not in follow_up_prompt


def test_gemini_retries_one_transient_server_failure_and_caps_output_tokens():
    attempts = 0

    def respond(_request):
        nonlocal attempts
        attempts += 1
        request_body = json.loads(_request.content)
        assert request_body["generationConfig"] == {
            "maxOutputTokens": 1000,
            "thinkingConfig": {"thinkingLevel": "LOW"},
        }
        if attempts == 1:
            return httpx.Response(503, text="temporary upstream outage")
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Recovered"}]}}]})

    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", gemini_api_key=SecretStr("private-test-key"))
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        provider = GeminiProvider(settings, client)
        answer = provider.generate(system_instruction="system", contents=[{"role": "user", "parts": [{"text": "hello"}]}])
    assert answer == "Recovered"
    assert attempts == 2


def test_invalid_assistant_task_suggestions_are_rejected_without_task_mutation(client):
    project = client.post("/api/v1/projects", json={"name": "Strict response project"}).json()
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", gemini_api_key=SecretStr("test-only-provider-key"))
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_ai_provider] = lambda: MockAIProvider(
        '{"suggestions":[{"title":"Unsafe proposal","priority":"urgent"}]}'
    )
    response = client.post("/api/v1/assistant/task-suggestions", json={"project_id": project["id"], "goal": "Plan this work"})
    assert response.status_code == 502
    assert client.get("/api/v1/tasks", params={"project_id": project["id"]}).json() == []


def test_readiness_reports_active_optional_adapters(client):
    settings = _github_settings()
    client.app.dependency_overrides[get_settings] = lambda: settings
    response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json()["github"] == "configured"
    assert response.json()["github_webhook"] == "configured"
    assert response.json()["gemini"] == "disabled"


def test_api_sets_baseline_security_headers(client):
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
