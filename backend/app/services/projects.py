from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.project import Project
from app.repositories.productivity import delete_recent_project_access
from app.repositories.profiles import ensure_profile
from app.repositories.projects import (
    add_project,
    get_owned_project,
    list_owned_projects,
)
from app.repositories.projects import (
    delete_project as delete_project_record,
)
from app.schemas.project import ProjectCreate, ProjectUpdate
from app.services.activity import record_activity
from app.services.notifications import create_user_notification


def list_projects(session: Session, user: UserIdentity, *, q: str | None, status_filter: str | None, sort: str) -> list[Project]:
    if sort not in {"updated", "name", "start_date"}:
        raise HTTPException(status_code=422, detail="sort must be updated, name, or start_date.")
    return list_owned_projects(session, user.id, q=q, status_filter=status_filter, sort=sort)


def get_project(session: Session, user: UserIdentity, project_id: UUID) -> Project:
    item = get_owned_project(session, user.id, project_id)
    if not item:
        raise HTTPException(status_code=404, detail="Project not found.")
    return item


def create_project(session: Session, user: UserIdentity, payload: ProjectCreate) -> Project:
    ensure_profile(session, user)
    values = payload.model_dump()
    if values["repository_url"] is not None:
        values["repository_url"] = str(values["repository_url"])
    item = Project(user_id=user.id, **values)
    if item.status == "completed":
        item.completed_at = datetime.now(UTC)
    add_project(session, item)
    record_activity(session, user_id=user.id, event_type="project_created", entity_type="project", entity_id=item.id, metadata={"name": item.name, "status": item.status})
    if item.status == "completed":
        record_activity(session, user_id=user.id, event_type="project_completed", entity_type="project", entity_id=item.id, metadata={"name": item.name})
        create_user_notification(session, user_id=user.id, dedupe_key=f"project-completed:{item.id}", notification_type="project_completed", title="Project completed", message=f"{item.name} was marked completed.", entity_type="project", entity_id=item.id)
    session.commit()
    session.refresh(item)
    return item


def update_project(session: Session, user: UserIdentity, project_id: UUID, payload: ProjectUpdate) -> Project:
    item = get_project(session, user, project_id)
    previous_status = item.status
    changes = payload.model_dump(exclude_unset=True)
    start_date = changes.get("start_date", item.start_date)
    target_date = changes.get("target_date", item.target_date)
    if start_date and target_date and target_date < start_date:
        raise HTTPException(status_code=422, detail="Target date must be on or after the start date.")
    if changes.get("repository_url") is not None:
        changes["repository_url"] = str(changes["repository_url"])
    for key, value in changes.items():
        setattr(item, key, value)
    if item.status == "completed" and previous_status != "completed":
        item.completed_at = datetime.now(UTC)
    elif previous_status == "completed" and item.status != "completed":
        item.completed_at = None
    event_type = "project_completed" if item.status == "completed" and previous_status != "completed" else "project_updated"
    record_activity(session, user_id=user.id, event_type=event_type, entity_type="project", entity_id=item.id, metadata={"name": item.name, "status": item.status})
    if event_type == "project_completed":
        create_user_notification(session, user_id=user.id, dedupe_key=f"project-completed:{item.id}:{item.completed_at.isoformat()}", notification_type="project_completed", title="Project completed", message=f"{item.name} was marked completed.", entity_type="project", entity_id=item.id)
    session.commit()
    session.refresh(item)
    return item


def archive_project(session: Session, user: UserIdentity, project_id: UUID) -> Project:
    item = get_project(session, user, project_id)
    item.status = "active" if item.status == "archived" else "archived"
    if item.status == "active":
        item.completed_at = None
    event = "project_updated" if item.status == "active" else "project_archived"
    record_activity(session, user_id=user.id, event_type=event, entity_type="project", entity_id=item.id, metadata={"name": item.name, "status": item.status})
    session.commit()
    session.refresh(item)
    return item


def delete_project(session: Session, user: UserIdentity, project_id: UUID) -> None:
    item = get_project(session, user, project_id)
    record_activity(session, user_id=user.id, event_type="project_deleted", entity_type="project", entity_id=item.id, metadata={"name": item.name})
    delete_recent_project_access(session, user.id, item.id)
    delete_project_record(session, item)
    session.commit()
