from datetime import UTC, datetime, timedelta
from uuid import uuid4

from cryptography.fernet import Fernet
from pydantic import SecretStr

from app.api.integrations import get_github_client
from app.core.auth import UserIdentity, get_current_user
from app.core.config import Settings, get_settings
from app.integrations.github import GitHubRepository, MockGitHubClient


def test_unauthenticated_endpoint_requires_identity(client):
    client.app.dependency_overrides.clear()
    response = client.get("/api/v1/projects")
    assert response.status_code == 401


def test_project_task_dashboard_and_activity_flow(client):
    project_response = client.post("/api/v1/projects", json={
        "name": "Compiler",
        "description": "Build a small compiler",
        "status": "active",
        "tech_stack": ["Python", "Python", "Rust"],
        "repository_url": "https://github.com/acme/compiler",
    })
    assert project_response.status_code == 201, project_response.text
    project = project_response.json()
    assert project["tech_stack"] == ["Python", "Rust"]
    assert project["user_id"] == str(client.identity.id)
    renamed = client.patch(f"/api/v1/projects/{project['id']}", json={"name": "Compiler Core"})
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Compiler Core"
    assert [item["name"] for item in client.get("/api/v1/projects?q=Compiler%20Core&status=active&sort=name").json()] == ["Compiler Core"]

    task_response = client.post("/api/v1/tasks", json={
        "title": "Add parser",
        "project_id": project["id"],
        "priority": "high",
        "status": "todo",
    })
    assert task_response.status_code == 201, task_response.text
    task = task_response.json()
    updated = client.patch(f"/api/v1/tasks/{task['id']}", json={"status": "done"})
    assert updated.status_code == 200
    filtered = client.get("/api/v1/tasks?status=done&priority=high&q=parser")
    assert [item["id"] for item in filtered.json()] == [task["id"]]

    dashboard = client.get("/api/v1/dashboard").json()
    assert dashboard["total_projects"] == 1
    assert dashboard["active_projects"] == 1
    assert dashboard["pending_tasks"] == 0
    assert dashboard["project_progress"][0]["progress_percent"] == 100

    activity = client.get("/api/v1/activity").json()["items"]
    assert {item["event_type"] for item in activity} >= {"project_created", "task_created", "task_updated", "task_completed"}


def test_project_and_task_ownership_is_enforced(client):
    project_id = client.post("/api/v1/projects", json={"name": "Private"}).json()["id"]
    task_id = client.post("/api/v1/tasks", json={"title": "Private task", "project_id": project_id}).json()["id"]
    original_identity = client.identity
    from app.core.auth import UserIdentity
    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.get(f"/api/v1/projects/{project_id}").status_code == 404
    assert client.patch(f"/api/v1/tasks/{task_id}", json={"status": "done"}).status_code == 404
    assert client.post("/api/v1/tasks", json={"title": "Cross-owner", "project_id": project_id}).status_code == 404
    client.app.dependency_overrides[get_current_user] = lambda: original_identity


def test_validation_and_archive(client):
    invalid = client.post("/api/v1/projects", json={"name": "x", "status": "fake"})
    assert invalid.status_code == 422
    assert client.post("/api/v1/projects", json={"name": "   "}).status_code == 422
    assert client.post("/api/v1/tasks", json={"title": "   "}).status_code == 422
    assert client.post("/api/v1/projects", json={"name": "Dates", "start_date": "2026-04-20", "target_date": "2026-04-19"}).status_code == 422
    project_id = client.post("/api/v1/projects", json={"name": "Valid"}).json()["id"]
    assert client.patch(f"/api/v1/projects/{project_id}", json={"name": None}).status_code == 422
    dated = client.post("/api/v1/projects", json={"name": "Dated", "start_date": "2026-04-20", "target_date": "2026-04-25"}).json()
    assert client.patch(f"/api/v1/projects/{dated['id']}", json={"target_date": "2026-04-19"}).status_code == 422
    assert client.post(f"/api/v1/projects/{project_id}/archive").json()["status"] == "archived"
    assert client.post(f"/api/v1/projects/{project_id}/archive").json()["status"] == "active"


def test_profile_preferences_and_delete_cascades(client):
    profile = client.get("/api/v1/me")
    assert profile.status_code == 200
    assert profile.json()["email"] == "dev@example.test"
    updated = client.patch("/api/v1/me", json={"display_name": "Dev Sphere"})
    assert updated.status_code == 200
    assert updated.json()["display_name"] == "Dev Sphere"
    assert client.put("/api/v1/me/preferences", json={"theme": "dark"}).json()["theme"] == "dark"
    project_id = client.post("/api/v1/projects", json={"name": "Remove me"}).json()["id"]
    task_id = client.post("/api/v1/tasks", json={"title": "Child", "project_id": project_id}).json()["id"]
    assert client.delete(f"/api/v1/projects/{project_id}").status_code == 204
    assert client.get(f"/api/v1/tasks/{task_id}").status_code == 404


def test_github_stays_disconnected_without_configuration(client):
    status = client.get("/api/v1/integrations")
    assert status.status_code == 200
    assert status.json()[0]["status"] == "unconfigured"
    assert status.json()[0]["configured"] is False
    assert "GITHUB_APP_CLIENT_ID" in status.json()[0]["message"]
    repositories = client.get("/api/v1/integrations/github/repositories")
    assert repositories.status_code == 503
    assert "GITHUB_APP_CLIENT_ID" in repositories.json()["detail"]


def test_cross_owner_task_project_link_is_rejected(client):
    project_id = client.post("/api/v1/projects", json={"name": "Mine"}).json()["id"]
    from app.core.auth import UserIdentity
    other = UserIdentity(id=uuid4())
    client.app.dependency_overrides[get_current_user] = lambda: other
    response = client.post("/api/v1/tasks", json={"title": "Bad link", "project_id": project_id})
    assert response.status_code == 404


def test_empty_dashboard_is_based_on_empty_database(client):
    response = client.get("/api/v1/dashboard")
    assert response.status_code == 200
    assert response.json() == {
        "total_projects": 0,
        "active_projects": 0,
        "completed_projects": 0,
        "pending_tasks": 0,
        "recent_projects": [],
        "project_progress": [],
        "recent_activity": [],
        "focus_tasks": [],
    }


def test_dashboard_focus_orders_due_work_and_omits_completed_and_archived(client):
    today = datetime.now(UTC).date()
    archived = client.post("/api/v1/projects", json={"name": "Archived", "status": "archived"}).json()
    for task in [
        {"title": "Later", "priority": "critical"},
        {"title": "Due today", "priority": "low", "due_date": today.isoformat()},
        {"title": "Overdue", "priority": "medium", "due_date": (today - timedelta(days=1)).isoformat()},
        {"title": "Finished", "status": "done"},
        {"title": "Archived work", "project_id": archived["id"]},
    ]:
        assert client.post("/api/v1/tasks", json=task).status_code == 201
    response = client.get("/api/v1/dashboard")
    assert response.status_code == 200
    assert [task["title"] for task in response.json()["focus_tasks"]] == ["Overdue", "Due today", "Later"]


def test_github_connect_sync_repository_detail_and_project_association(client):
    repository = GitHubRepository(
        provider_repository_id="987",
        name="service",
        full_name="dev/service",
        url="https://github.com/dev/service",
        default_branch="main",
        visibility="private",
        description="API service",
        primary_language="Python",
    )
    github = MockGitHubClient([repository])
    settings = Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
        github_app_client_id="client-id",
        github_app_client_secret=SecretStr("client-secret"),
        github_app_callback_url="http://localhost:8000/api/v1/integrations/github/callback",
        github_token_encryption_key=SecretStr(Fernet.generate_key().decode()),
    )
    client.app.dependency_overrides[get_settings] = lambda: settings
    client.app.dependency_overrides[get_github_client] = lambda: github

    connect = client.post("/api/v1/integrations/github/connect")
    assert connect.status_code == 200
    from urllib.parse import parse_qs, urlparse
    state = parse_qs(urlparse(connect.json()["authorization_url"]).query)["state"][0]
    callback = client.get("/api/v1/integrations/github/callback", params={"code": "test-code", "state": state}, follow_redirects=False)
    assert callback.status_code == 303
    assert "github=connected" in callback.headers["location"]
    replay = client.get("/api/v1/integrations/github/callback", params={"code": "test-code", "state": state}, follow_redirects=False)
    assert "invalid_or_expired_state" in replay.headers["location"]

    synced = client.post("/api/v1/integrations/github/sync")
    assert synced.status_code == 200, synced.text
    assert synced.json()["synchronized"] == 1
    assert any(item["notification_type"] == "github_sync_completed" for item in client.get("/api/v1/notifications").json()["items"])
    repositories = client.get("/api/v1/integrations/github/repositories?q=service&visibility=private")
    assert repositories.status_code == 200, repositories.text
    repo = repositories.json()["items"][0]
    assert repo["primary_language"] == "Python"
    details = client.get(f"/api/v1/integrations/github/repositories/{repo['id']}")
    assert details.status_code == 200, details.text
    assert details.json()["open_pull_requests"] == 0
    assert details.json()["cached"] is False
    assert client.get(f"/api/v1/integrations/github/repositories/{repo['id']}").json()["cached"] is True

    project = client.post("/api/v1/projects", json={"name": "Service project"}).json()
    linked = client.post(f"/api/v1/integrations/projects/{project['id']}/repositories", json={"repository_id": repo["id"]})
    assert linked.status_code == 200, linked.text
    assert linked.json()[0]["full_name"] == "dev/service"
    assert client.get(f"/api/v1/integrations/projects/{project['id']}/repositories").json()[0]["id"] == repo["id"]
    assert client.delete(f"/api/v1/integrations/projects/{project['id']}/repositories/{repo['id']}").status_code == 204

    # If deployment configuration is removed, stored OAuth records must not
    # make the disabled integration appear connected or usable.
    client.app.dependency_overrides[get_settings] = lambda: Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
    )
    status = client.get("/api/v1/integrations")
    assert status.json()[0]["status"] == "unconfigured"
    assert status.json()[0]["connected"] is False
    repositories = client.get("/api/v1/integrations/github/repositories")
    assert repositories.status_code == 503
    assert "GITHUB_APP_CLIENT_ID" in repositories.json()["detail"]


def test_notifications_are_real_deduplicated_and_owner_scoped(client):
    task = client.post("/api/v1/tasks", json={
        "title": "Expired task",
        "due_date": "2000-01-01",
    }).json()
    project = client.post("/api/v1/projects", json={
        "name": "Upcoming milestone",
        "target_date": (datetime.now(UTC).date() + timedelta(days=3)).isoformat(),
    }).json()
    page = client.get("/api/v1/notifications")
    assert page.status_code == 200, page.text
    assert page.json()["unread_count"] == 2
    assert {item["notification_type"] for item in page.json()["items"]} == {"task_overdue", "project_milestone"}
    assert client.get("/api/v1/notifications").json()["unread_count"] == 2
    overdue = next(item for item in page.json()["items"] if item["entity_id"] == task["id"])
    client.app.dependency_overrides[get_current_user] = lambda: UserIdentity(id=uuid4())
    assert client.post(f"/api/v1/notifications/{overdue['id']}/read").status_code == 404
    assert client.post(f"/api/v1/integrations/projects/{project['id']}/repositories", json={"repository_id": str(uuid4())}).status_code == 404
