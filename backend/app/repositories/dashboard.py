from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import case, func, or_, select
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
    progress_projects = projects[:4]
    task_counts = {}
    if progress_projects:
        counts = session.execute(
            select(
                Task.project_id,
                func.count(Task.id),
                func.count(Task.id).filter(Task.status == "done"),
            )
            .where(Task.user_id == user_id, Task.project_id.in_([p.id for p in progress_projects]))
            .group_by(Task.project_id)
        )
        task_counts = {project_id: (total, completed) for project_id, total, completed in counts}
    progress = [
        {"project": project, "total_tasks": task_counts.get(project.id, (0, 0))[0],
         "completed_tasks": task_counts.get(project.id, (0, 0))[1]}
        for project in progress_projects
    ]

    today = datetime.now(UTC).date()
    due_rank = case((Task.due_date < today, 0), (Task.due_date == today, 1), else_=2)
    priority_rank = case(
        (Task.priority == "critical", 0), (Task.priority == "high", 1),
        (Task.priority == "medium", 2), else_=3,
    )
    focus_tasks = list(session.scalars(
        select(Task)
        .outerjoin(Project, Task.project_id == Project.id)
        .where(
            Task.user_id == user_id, Task.status != "done",
            or_(Task.project_id.is_(None), Project.status != "archived"),
        )
        .order_by(due_rank, priority_rank, Task.due_date.asc().nulls_last(), Task.id)
        .limit(5)
    ))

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
        "focus_tasks": focus_tasks,
    }
