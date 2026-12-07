from datetime import date, datetime
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.profile import UserPreference
from app.models.project import Project
from app.models.task import Task


def add_notification_once(session: Session, values: dict) -> bool:
    dialect = session.get_bind().dialect.name
    if dialect == "postgresql":
        statement = pg_insert(Notification).values(**values).on_conflict_do_nothing(
            index_elements=["user_id", "dedupe_key"]
        )
        return bool(session.execute(statement).rowcount)
    if dialect == "sqlite":
        statement = sqlite_insert(Notification).values(**values).on_conflict_do_nothing(
            index_elements=["user_id", "dedupe_key"]
        )
        return bool(session.execute(statement).rowcount)
    existing = session.scalar(select(Notification.id).where(
        Notification.user_id == values["user_id"], Notification.dedupe_key == values["dedupe_key"]
    ))
    if existing:
        return False
    session.add(Notification(**values))
    session.flush()
    return True


def list_notifications(session: Session, user_id: UUID, *, limit: int, offset: int) -> list[Notification]:
    return list(session.scalars(
        select(Notification).where(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc(), Notification.id)
        .offset(offset).limit(limit)
    ))


def count_unread_notifications(session: Session, user_id: UUID) -> int:
    return session.scalar(select(func.count()).select_from(Notification).where(
        Notification.user_id == user_id, Notification.read_at.is_(None)
    )) or 0


def get_owned_notification(session: Session, user_id: UUID, notification_id: UUID) -> Notification | None:
    return session.scalar(select(Notification).where(Notification.user_id == user_id, Notification.id == notification_id))


def mark_all_notifications_read(session: Session, user_id: UUID, read_at: datetime) -> int:
    result = session.execute(
        update(Notification).where(Notification.user_id == user_id, Notification.read_at.is_(None)).values(read_at=read_at)
    )
    return int(result.rowcount or 0)


def get_notification_preferences(session: Session, user_id: UUID) -> UserPreference | None:
    return session.get(UserPreference, user_id)


def tasks_with_upcoming_deadline(session: Session, user_id: UUID, through_date: date) -> list[Task]:
    return list(session.scalars(select(Task).where(
        Task.user_id == user_id,
        Task.status != "done",
        Task.due_date.is_not(None),
        Task.due_date <= through_date,
    ).order_by(Task.due_date).limit(500)))


def projects_with_upcoming_milestone(session: Session, user_id: UUID, start_date: date, end_date: date) -> list[Project]:
    return list(session.scalars(select(Project).where(
        Project.user_id == user_id,
        Project.status.not_in(["completed", "archived"]),
        Project.target_date.is_not(None),
        Project.target_date >= start_date,
        Project.target_date <= end_date,
    ).order_by(Project.target_date).limit(300)))
