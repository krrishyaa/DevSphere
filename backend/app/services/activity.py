from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.activity import Activity
from app.repositories.activity import add_activity, get_user_activity, list_user_activity
from app.repositories.profiles import ensure_profile


def record_activity(
    session: Session,
    *,
    user_id: UUID,
    event_type: str,
    entity_type: str | None = None,
    entity_id: UUID | None = None,
    metadata: dict | None = None,
) -> Activity:
    item = Activity(
        user_id=user_id,
        event_type=event_type,
        related_entity_type=entity_type,
        related_entity_id=entity_id,
        event_metadata=metadata or {},
    )
    add_activity(session, item)
    return item


def list_activity(session: Session, user: UserIdentity, *, limit: int, offset: int, period: str, project_id: UUID | None = None, activity_id: UUID | None = None):
    if activity_id is not None:
        item = get_user_activity(session, user.id, activity_id)
        if not item:
            raise HTTPException(status_code=404, detail="Activity not found.")
        if project_id is not None:
            from app.models.task import Task

            belongs = item.related_entity_type == "project" and item.related_entity_id == project_id
            if item.related_entity_type == "task" and item.related_entity_id is not None:
                belongs = session.scalar(select(Task.id).where(Task.id == item.related_entity_id, Task.user_id == user.id, Task.project_id == project_id)) is not None
            if not belongs:
                raise HTTPException(status_code=404, detail="Activity not found.")
        return [item]
    if project_id is not None:
        from app.repositories.projects import get_owned_project

        if not get_owned_project(session, user.id, project_id):
            raise HTTPException(status_code=404, detail="Project not found.")
    ensure_profile(session, user)
    since = None
    if period != "all":
        since = datetime.now(UTC) - timedelta(days=7 if period == "week" else 30)
    items = list_user_activity(session, user.id, limit=limit, offset=offset, since=since, project_id=project_id)
    session.commit()
    return items
