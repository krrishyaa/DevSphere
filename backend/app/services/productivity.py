from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.repositories.productivity import (
    list_recent_projects,
    list_recent_tasks,
    touch_recent_access,
)
from app.repositories.projects import get_owned_project
from app.repositories.tasks import get_owned_task
from app.schemas.productivity import RecentAccessRead


def record_recent_access(session: Session, user: UserIdentity, entity_type: str, entity_id: UUID) -> None:
    if entity_type == "project" and not get_owned_project(session, user.id, entity_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    if entity_type == "task" and not get_owned_task(session, user.id, entity_id):
        raise HTTPException(status_code=404, detail="Task not found.")
    touch_recent_access(session, user.id, entity_type, entity_id, datetime.now(UTC))
    session.commit()


def get_recent_access(session: Session, user: UserIdentity) -> list[RecentAccessRead]:
    items = list_recent_projects(session, user.id, 10) + list_recent_tasks(session, user.id, 10)
    items.sort(key=lambda item: item["accessed_at"], reverse=True)
    return [RecentAccessRead.model_validate(item) for item in items[:10]]
