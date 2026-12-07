from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity import Activity


def add_activity(session: Session, item: Activity) -> None:
    session.add(item)


def list_user_activity(
    session: Session,
    user_id: UUID,
    *,
    limit: int,
    offset: int,
    since: datetime | None = None,
) -> list[Activity]:
    statement = select(Activity).where(Activity.user_id == user_id)
    if since is not None:
        statement = statement.where(Activity.created_at >= since)
    return list(session.scalars(statement.order_by(Activity.created_at.desc(), Activity.id).offset(offset).limit(limit)))


def recent_user_activity(session: Session, user_id: UUID, limit: int) -> list[Activity]:
    return list(session.scalars(
        select(Activity)
        .where(Activity.user_id == user_id)
        .order_by(Activity.created_at.desc(), Activity.id)
        .limit(limit)
    ))
