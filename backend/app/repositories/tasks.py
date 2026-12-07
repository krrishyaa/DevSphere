from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.task import Task


def list_owned_tasks(
    session: Session,
    user_id: UUID,
    *,
    q: str | None,
    status_filter: str | None,
    priority: str | None,
    project_id: UUID | None,
) -> list[Task]:
    statement = select(Task).where(Task.user_id == user_id)
    if q:
        statement = statement.where(Task.title.ilike(f"%{q}%"))
    if status_filter:
        statement = statement.where(Task.status == status_filter)
    if priority:
        statement = statement.where(Task.priority == priority)
    if project_id:
        statement = statement.where(Task.project_id == project_id)
    return list(session.scalars(statement.order_by(Task.due_date.asc().nullslast(), Task.created_at.desc()).limit(300)))


def get_owned_task(session: Session, user_id: UUID, task_id: UUID) -> Task | None:
    return session.scalar(select(Task).where(Task.id == task_id, Task.user_id == user_id))


def has_owned_project(session: Session, user_id: UUID, project_id: UUID) -> bool:
    return session.scalar(select(Project.id).where(Project.id == project_id, Project.user_id == user_id)) is not None


def add_task(session: Session, task: Task) -> None:
    session.add(task)
    session.flush()


def delete_task(session: Session, task: Task) -> None:
    session.delete(task)
