from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.repositories.analytics import get_analytics_records
from app.repositories.projects import get_owned_project
from app.schemas.analytics import AnalyticsRead, ProjectProgressPoint, TrendPoint

ProjectGrain = Literal["day", "week", "month"]


def get_analytics(
    session: Session,
    user: UserIdentity,
    *,
    days: int,
    grain: ProjectGrain,
    project_id: UUID | None,
) -> AnalyticsRead:
    if project_id and not get_owned_project(session, user.id, project_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    end = datetime.now(UTC)
    start = end - timedelta(days=days - 1)
    records = get_analytics_records(session, user.id, start=start, project_id=project_id)
    project_counts = {key: int(value) for key, value in records["project_status"].items()}
    task_counts = {key: int(value) for key, value in records["task_status"].items()}
    priority_counts = {key: int(value) for key, value in records["priority_counts"].items()}
    for key in ("planning", "active", "on_hold", "completed", "archived"):
        project_counts.setdefault(key, 0)
    for key in ("todo", "in_progress", "done", "blocked"):
        task_counts.setdefault(key, 0)
    for key in ("low", "medium", "high", "critical"):
        priority_counts.setdefault(key, 0)

    project_progress = [
        ProjectProgressPoint(
            **item,
            progress_percent=round(item["completed_tasks"] * 100 / item["total_tasks"]) if item["total_tasks"] else 0,
        )
        for item in records["project_progress"]
    ]
    progress_distribution = {"no_tasks": 0, "not_started": 0, "1_25": 0, "26_50": 0, "51_75": 0, "76_99": 0, "complete": 0}
    for item in project_progress:
        progress = item.progress_percent
        bucket = "no_tasks" if item.total_tasks == 0 else "not_started" if progress == 0 else "1_25" if progress <= 25 else "26_50" if progress <= 50 else "51_75" if progress <= 75 else "76_99" if progress < 100 else "complete"
        progress_distribution[bucket] += 1

    buckets: dict[date, dict[str, int]] = defaultdict(lambda: {"activity_count": 0, "completed_tasks": 0, "completed_projects": 0})
    end_date = end.date()
    start_date = start.date()
    for activity in records["activities"]:
        activity_at = _as_utc(activity.created_at)
        bucket = _bucket(activity_at.date(), grain)
        buckets[bucket]["activity_count"] += 1
        if activity.event_type == "task_completed":
            buckets[bucket]["completed_tasks"] += 1
        if activity.event_type == "project_completed":
            buckets[bucket]["completed_projects"] += 1
    timeline = [TrendPoint(date=period, **buckets[period]) for period in _periods(start_date, end_date, grain)]

    return AnalyticsRead(
        start_date=start_date,
        end_date=end_date,
        project_id=project_id,
        project_status_counts=project_counts,
        project_progress_distribution=progress_distribution,
        current_project_progress=project_progress,
        total_projects=sum(project_counts.values()),
        active_projects=project_counts["active"],
        completed_projects=project_counts["completed"],
        task_status_counts=task_counts,
        total_tasks=sum(task_counts.values()),
        completed_tasks=task_counts["done"],
        pending_tasks=sum(value for key, value in task_counts.items() if key != "done"),
        overdue_tasks=int(records["overdue_tasks"]),
        blocked_tasks=task_counts["blocked"],
        priority_counts=priority_counts,
        total_activity=len(records["activities"]),
        completion_timeline=timeline,
    )


def _bucket(value: date, grain: ProjectGrain) -> date:
    if grain == "week":
        return value - timedelta(days=value.weekday())
    if grain == "month":
        return value.replace(day=1)
    return value


def _periods(start: date, end: date, grain: ProjectGrain) -> list[date]:
    current = _bucket(start, grain)
    final = _bucket(end, grain)
    result = []
    while current <= final:
        result.append(current)
        if grain == "day":
            current += timedelta(days=1)
        elif grain == "week":
            current += timedelta(days=7)
        else:
            current = (current.replace(day=28) + timedelta(days=4)).replace(day=1)
    return result


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)
