from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.task import Task


def get_dashboard_data(session: Session, user_id: UUID) -> dict:
    def count_projects(*filters) -> int:
        return session.scalar(select(func.count()).select_from(Project).where(Project.user_id == user_id, *filters)) or 0

    projects = list(session.scalars(
        select(Project)
        .where(Project.user_id == user_id, Project.status != "archived")
        .order_by(Project.updated_at.desc(), Project.id)
        .limit(5)
    ))
    progress = []
    for project in projects[:4]:
        total = session.scalar(
            select(func.count()).select_from(Task).where(Task.project_id == project.id, Task.user_id == user_id)
        ) or 0
        completed = session.scalar(
            select(func.count()).select_from(Task).where(
                Task.project_id == project.id, Task.user_id == user_id, Task.status == "done"
            )
        ) or 0
        progress.append({"project": project, "total_tasks": total, "completed_tasks": completed})

    pending = session.scalar(
        select(func.count()).select_from(Task).where(Task.user_id == user_id, Task.status != "done")
    ) or 0
    return {
        "total_projects": count_projects(),
        "active_projects": count_projects(Project.status == "active"),
        "completed_projects": count_projects(Project.status == "completed"),
        "pending_tasks": pending,
        "recent_projects": projects,
        "project_progress": progress,
    }
