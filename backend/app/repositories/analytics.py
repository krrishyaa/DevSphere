from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.models.activity import Activity
from app.models.project import Project
from app.models.task import Task


def get_analytics_records(session: Session, user_id: UUID, *, start: datetime, project_id: UUID | None) -> dict:
    project_statement = select(Project.status, func.count()).where(Project.user_id == user_id)
    task_statement = select(Task.status, func.count()).where(Task.user_id == user_id)
    priority_statement = select(Task.priority, func.count()).where(Task.user_id == user_id)
    progress_statement = select(
        Project.id,
        Project.name,
        Project.status,
        func.count(Task.id),
        func.coalesce(func.sum(case((Task.status == "done", 1), else_=0)), 0),
    ).outerjoin(Task, (Task.project_id == Project.id) & (Task.user_id == user_id)).where(Project.user_id == user_id)
    activity_statement = select(Activity).where(Activity.user_id == user_id, Activity.created_at >= start)
    if project_id:
        project_statement = project_statement.where(Project.id == project_id)
        progress_statement = progress_statement.where(Project.id == project_id)
        task_statement = task_statement.where(Task.project_id == project_id)
        priority_statement = priority_statement.where(Task.project_id == project_id)
        owned_task_ids = select(Task.id).where(Task.user_id == user_id, Task.project_id == project_id)
        activity_statement = activity_statement.where(or_(
            (Activity.related_entity_type == "project") & (Activity.related_entity_id == project_id),
            (Activity.related_entity_type == "task") & (Activity.related_entity_id.in_(owned_task_ids)),
        ))
    project_status = dict(session.execute(project_statement.group_by(Project.status)).all())
    progress_rows = session.execute(progress_statement.group_by(Project.id, Project.name, Project.status).order_by(Project.name)).all()
    task_status = dict(session.execute(task_statement.group_by(Task.status)).all())
    priority_counts = dict(session.execute(priority_statement.group_by(Task.priority)).all())
    overdue_statement = select(func.count()).select_from(Task).where(
        Task.user_id == user_id,
        Task.status != "done",
        Task.due_date.is_not(None),
        Task.due_date < datetime.now(UTC).date(),
    )
    if project_id:
        overdue_statement = overdue_statement.where(Task.project_id == project_id)
    activities = list(session.scalars(activity_statement.order_by(Activity.created_at.asc()).limit(10_000)))
    return {
        "project_status": project_status,
        "project_progress": [
            {"project_id": project_id, "name": name, "status": status, "total_tasks": int(total), "completed_tasks": int(done)}
            for project_id, name, status, total, done in progress_rows
        ],
        "task_status": task_status,
        "priority_counts": priority_counts,
        "overdue_tasks": session.scalar(overdue_statement) or 0,
        "activities": activities,
    }
