from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.task import Task
from app.repositories.productivity import delete_recent_task_access
from app.repositories.profiles import ensure_profile
from app.repositories.tasks import (
    add_task,
    get_owned_task,
    has_owned_project,
    list_owned_tasks,
)
from app.repositories.tasks import (
    delete_task as delete_task_record,
)
from app.schemas.task import TaskCreate, TaskUpdate
from app.services.activity import record_activity


def list_tasks(session: Session, user: UserIdentity, *, q: str | None, status_filter: str | None, priority: str | None, project_id: UUID | None) -> list[Task]:
    return list_owned_tasks(session, user.id, q=q, status_filter=status_filter, priority=priority, project_id=project_id)


def get_task(session: Session, user: UserIdentity, task_id: UUID) -> Task:
    item = get_owned_task(session, user.id, task_id)
    if not item:
        raise HTTPException(status_code=404, detail="Task not found.")
    return item


def _check_project(session: Session, user: UserIdentity, project_id: UUID | None) -> None:
    if project_id and not has_owned_project(session, user.id, project_id):
        raise HTTPException(status_code=404, detail="Project not found.")


def create_task(session: Session, user: UserIdentity, payload: TaskCreate) -> Task:
    ensure_profile(session, user)
    _check_project(session, user, payload.project_id)
    item = Task(user_id=user.id, **payload.model_dump())
    add_task(session, item)
    record_activity(session, user_id=user.id, event_type="task_created", entity_type="task", entity_id=item.id, metadata={"title": item.title})
    if item.status == "done":
        record_activity(session, user_id=user.id, event_type="task_completed", entity_type="task", entity_id=item.id, metadata={"title": item.title})
    session.commit()
    session.refresh(item)
    return item


def update_task(session: Session, user: UserIdentity, task_id: UUID, payload: TaskUpdate) -> Task:
    item = get_task(session, user, task_id)
    changes = payload.model_dump(exclude_unset=True)
    _check_project(session, user, changes.get("project_id", item.project_id))
    was_done = item.status == "done"
    for key, value in changes.items():
        setattr(item, key, value)
    record_activity(session, user_id=user.id, event_type="task_updated", entity_type="task", entity_id=item.id, metadata={"title": item.title})
    if not was_done and item.status == "done":
        record_activity(session, user_id=user.id, event_type="task_completed", entity_type="task", entity_id=item.id, metadata={"title": item.title})
    session.commit()
    session.refresh(item)
    return item


def delete_task(session: Session, user: UserIdentity, task_id: UUID) -> None:
    item = get_task(session, user, task_id)
    record_activity(session, user_id=user.id, event_type="task_deleted", entity_type="task", entity_id=item.id, metadata={"title": item.title})
    delete_recent_task_access(session, user.id, item.id)
    delete_task_record(session, item)
    session.commit()
