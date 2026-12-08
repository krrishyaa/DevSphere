from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.activity import Activity
from app.models.project import Project
from app.models.task import Task


def export_records(
    session: Session,
    user_id: UUID,
    *,
    resource: str,
    project_id: UUID | None,
    days: int | None,
    limit: int,
    offset: int,
) -> tuple[list[dict], int]:
    if resource == "projects":
        columns = (
            Project.id,
            Project.name,
            Project.description,
            Project.status,
            Project.tech_stack,
            Project.repository_url,
            Project.start_date,
            Project.target_date,
            Project.completed_at,
            Project.created_at,
            Project.updated_at,
        )
        statement = select(*columns).where(Project.user_id == user_id)
        count_statement = select(func.count()).select_from(Project).where(Project.user_id == user_id)
        ordering = (Project.updated_at.desc(), Project.id)
    elif resource == "tasks":
        statement = select(
            Task.id,
            Task.project_id,
            Task.title,
            Task.description,
            Task.status,
            Task.priority,
            Task.due_date,
            Task.created_at,
            Task.updated_at,
        ).where(Task.user_id == user_id)
        count_statement = select(func.count()).select_from(Task).where(Task.user_id == user_id)
        if project_id is not None:
            statement = statement.where(Task.project_id == project_id)
            count_statement = count_statement.where(Task.project_id == project_id)
        ordering = (Task.created_at.desc(), Task.id)
    elif resource == "activity":
        statement = select(
            Activity.id,
            Activity.event_type,
            Activity.related_entity_type.label("entity_type"),
            Activity.related_entity_id.label("entity_id"),
            Activity.event_metadata.label("metadata"),
            Activity.created_at,
        ).where(Activity.user_id == user_id)
        count_statement = select(func.count()).select_from(Activity).where(Activity.user_id == user_id)
        if project_id is not None:
            project_task_ids = select(Task.id).where(Task.user_id == user_id, Task.project_id == project_id)
            project_filter = (
                (Activity.related_entity_type == "project") & (Activity.related_entity_id == project_id)
            ) | (
                (Activity.related_entity_type == "task") & Activity.related_entity_id.in_(project_task_ids)
            )
            statement = statement.where(project_filter)
            count_statement = count_statement.where(project_filter)
        if days is not None:
            since = datetime.now(UTC) - timedelta(days=days)
            statement = statement.where(Activity.created_at >= since)
            count_statement = count_statement.where(Activity.created_at >= since)
        ordering = (Activity.created_at.desc(), Activity.id)
    else:
        raise ValueError("Unsupported export resource.")

    total = int(session.scalar(count_statement) or 0)
    rows = [dict(row) for row in session.execute(statement.order_by(*ordering).offset(offset).limit(limit)).mappings()]
    return rows, total


def project_report_records(session: Session, user_id: UUID, project_id: UUID) -> tuple[Project | None, list[Task], int, int, dict[str, int]]:
    project = session.scalar(select(Project).where(Project.id == project_id, Project.user_id == user_id))
    if not project:
        return None, [], 0, 0, {}
    task_count = int(session.scalar(select(func.count()).select_from(Task).where(
        Task.user_id == user_id, Task.project_id == project_id
    )) or 0)
    tasks = list(session.scalars(
        select(Task).where(Task.user_id == user_id, Task.project_id == project_id)
        .order_by(Task.due_date.asc().nullslast(), Task.created_at.desc(), Task.id).limit(2000)
    ))
    overdue = int(session.scalar(select(func.count()).select_from(Task).where(
        Task.user_id == user_id,
        Task.project_id == project_id,
        Task.status != "done",
        Task.due_date.is_not(None),
        Task.due_date < datetime.now(UTC).date(),
    )) or 0)
    task_status_counts = {
        status: int(count)
        for status, count in session.execute(
            select(Task.status, func.count()).where(
                Task.user_id == user_id, Task.project_id == project_id
            ).group_by(Task.status)
        )
    }
    return project, tasks, task_count, overdue, task_status_counts
