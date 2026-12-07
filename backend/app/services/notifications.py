from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.notification import Notification
from app.models.profile import utc_now
from app.repositories.notifications import (
    add_notification_once,
    count_unread_notifications,
    get_notification_preferences,
    get_owned_notification,
    list_notifications,
    mark_all_notifications_read,
    projects_with_upcoming_milestone,
    tasks_with_upcoming_deadline,
)
from app.repositories.profiles import ensure_profile, get_or_create_preference
from app.schemas.notifications import NotificationPage


def create_user_notification(
    session: Session,
    *,
    user_id: UUID,
    dedupe_key: str,
    notification_type: str,
    title: str,
    message: str,
    entity_type: str | None = None,
    entity_id: UUID | None = None,
) -> bool:
    preferences = get_notification_preferences(session, user_id)
    if preferences and not preferences.notifications_enabled:
        return False
    return add_notification_once(session, {
        "user_id": user_id,
        "dedupe_key": dedupe_key[:300],
        "notification_type": notification_type[:40],
        "title": title[:180],
        "message": message,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "created_at": utc_now(),
    })


def get_notifications(session: Session, user: UserIdentity, *, limit: int, offset: int) -> NotificationPage:
    ensure_profile(session, user)
    preferences = get_or_create_preference(session, user.id)
    now = utc_now()
    today = now.date()
    if preferences.notifications_enabled and preferences.task_due_reminders:
        tasks = tasks_with_upcoming_deadline(session, user.id, today + timedelta(days=1))
        for task in tasks:
            overdue = task.due_date < today
            create_user_notification(
                session,
                user_id=user.id,
                dedupe_key=f"task:{task.id}:{'overdue' if overdue else 'deadline'}:{task.due_date.isoformat()}",
                notification_type="task_overdue" if overdue else "task_deadline",
                title="Task is overdue" if overdue else "Task deadline is approaching",
                message=f"{task.title} was due {task.due_date.isoformat()}." if overdue else f"{task.title} is due {task.due_date.isoformat()}.",
                entity_type="task",
                entity_id=task.id,
            )
    if preferences.notifications_enabled and preferences.project_milestone_reminders:
        projects = projects_with_upcoming_milestone(session, user.id, today, today + timedelta(days=7))
        for project in projects:
            create_user_notification(
                session,
                user_id=user.id,
                dedupe_key=f"project:{project.id}:milestone:{project.target_date.isoformat()}",
                notification_type="project_milestone",
                title="Project milestone is approaching",
                message=f"{project.name} has a target date of {project.target_date.isoformat()}.",
                entity_type="project",
                entity_id=project.id,
            )
    items = list_notifications(session, user.id, limit=limit, offset=offset)
    unread = count_unread_notifications(session, user.id)
    session.commit()
    return NotificationPage(items=items, limit=limit, offset=offset, unread_count=unread)


def mark_notification_read(session: Session, user: UserIdentity, notification_id: UUID) -> Notification:
    item = get_owned_notification(session, user.id, notification_id)
    if not item:
        raise HTTPException(status_code=404, detail="Notification not found.")
    item.read_at = item.read_at or datetime.now(UTC)
    session.commit()
    session.refresh(item)
    return item


def mark_all_read(session: Session, user: UserIdentity) -> int:
    count = mark_all_notifications_read(session, user.id, datetime.now(UTC))
    session.commit()
    return count
