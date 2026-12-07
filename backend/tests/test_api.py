from uuid import uuid4

from app.core.auth import get_current_user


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
    assert status.json()[0]["status"] == "disconnected"
    assert status.json()[0]["configured"] is False
    repositories = client.get("/api/v1/integrations/github/repositories")
    assert repositories.status_code == 503
    assert "GitHub App" in repositories.json()["detail"]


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
    }
