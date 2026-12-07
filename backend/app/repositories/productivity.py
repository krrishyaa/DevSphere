from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.models.productivity import RecentAccess
from app.models.project import Project
from app.models.task import Task


def touch_recent_access(session: Session, user_id: UUID, entity_type: str, entity_id: UUID, accessed_at: datetime) -> None:
    item = session.scalar(select(RecentAccess).where(
        RecentAccess.user_id == user_id,
        RecentAccess.entity_type == entity_type,
        RecentAccess.entity_id == entity_id,
    ))
    if item:
        item.accessed_at = accessed_at
    else:
        session.add(RecentAccess(
            user_id=user_id,
            entity_type=entity_type,
            entity_id=entity_id,
            accessed_at=accessed_at,
        ))
    session.flush()


def delete_recent_task_access(session: Session, user_id: UUID, task_id: UUID) -> None:
    session.execute(delete(RecentAccess).where(
        RecentAccess.user_id == user_id,
        RecentAccess.entity_type == "task",
        RecentAccess.entity_id == task_id,
    ))


def delete_recent_project_access(session: Session, user_id: UUID, project_id: UUID) -> None:
    project_task_ids = select(Task.id).where(Task.user_id == user_id, Task.project_id == project_id)
    session.execute(delete(RecentAccess).where(
        RecentAccess.user_id == user_id,
        or_(
            (RecentAccess.entity_type == "project") & (RecentAccess.entity_id == project_id),
            (RecentAccess.entity_type == "task") & RecentAccess.entity_id.in_(project_task_ids),
        ),
    ))


def list_recent_projects(session: Session, user_id: UUID, limit: int) -> list[dict]:
    rows = session.execute(
        select(Project, RecentAccess.accessed_at)
        .join(RecentAccess, RecentAccess.entity_id == Project.id)
        .where(
            RecentAccess.user_id == user_id,
            RecentAccess.entity_type == "project",
            Project.user_id == user_id,
        )
        .order_by(RecentAccess.accessed_at.desc())
        .limit(limit)
    ).all()
    return [{"entity_type": "project", "entity_id": project.id, "title": project.name, "url": f"/projects/{project.id}", "accessed_at": accessed_at} for project, accessed_at in rows]


def list_recent_tasks(session: Session, user_id: UUID, limit: int) -> list[dict]:
    rows = session.execute(
        select(Task, RecentAccess.accessed_at)
        .join(RecentAccess, RecentAccess.entity_id == Task.id)
        .where(
            RecentAccess.user_id == user_id,
            RecentAccess.entity_type == "task",
            Task.user_id == user_id,
        )
        .order_by(RecentAccess.accessed_at.desc())
        .limit(limit)
    ).all()
    return [{"entity_type": "task", "entity_id": task.id, "title": task.title, "url": f"/tasks?task_id={task.id}", "accessed_at": accessed_at} for task, accessed_at in rows]
