from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity import Activity
from app.models.task import Task


def add_activity(session: Session, item: Activity) -> None:
    session.add(item)


def get_user_activity(session: Session, user_id: UUID, activity_id: UUID) -> Activity | None:
    return session.scalar(select(Activity).where(Activity.id == activity_id, Activity.user_id == user_id))


def list_user_activity(
    session: Session,
    user_id: UUID,
    *,
    limit: int,
    offset: int,
    since: datetime | None = None,
    project_id: UUID | None = None,
    exclude_event_types: tuple[str, ...] = (),
) -> list[Activity]:
    statement = select(Activity).where(Activity.user_id == user_id)
    if since is not None:
        statement = statement.where(Activity.created_at >= since)
    if exclude_event_types:
        statement = statement.where(Activity.event_type.not_in(exclude_event_types))
    if project_id is not None:
        project_task_ids = select(Task.id).where(Task.user_id == user_id, Task.project_id == project_id)
        statement = statement.where(
            ((Activity.related_entity_type == "project") & (Activity.related_entity_id == project_id))
            | ((Activity.related_entity_type == "task") & Activity.related_entity_id.in_(project_task_ids))
        )
    return list(session.scalars(statement.order_by(Activity.created_at.desc(), Activity.id).offset(offset).limit(limit)))


def recent_user_activity(session: Session, user_id: UUID, limit: int) -> list[Activity]:
    return list(session.scalars(
        select(Activity)
        .where(Activity.user_id == user_id)
        .order_by(Activity.created_at.desc(), Activity.id)
        .limit(limit)
    ))
