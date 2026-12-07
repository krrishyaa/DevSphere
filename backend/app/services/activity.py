from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.activity import Activity
from app.repositories.activity import add_activity, list_user_activity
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


def list_activity(session: Session, user: UserIdentity, *, limit: int, offset: int, period: str):
    ensure_profile(session, user)
    since = None
    if period != "all":
        since = datetime.now(UTC) - timedelta(days=7 if period == "week" else 30)
    items = list_user_activity(session, user.id, limit=limit, offset=offset, since=since)
    session.commit()
    return items
