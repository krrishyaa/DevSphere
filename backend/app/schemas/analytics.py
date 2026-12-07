from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class TrendPoint(BaseModel):
    date: date
    activity_count: int
    completed_tasks: int
    completed_projects: int


class ProjectProgressPoint(BaseModel):
    project_id: UUID
    name: str
    status: Literal["planning", "active", "on_hold", "completed", "archived"]
    completed_tasks: int
    total_tasks: int
    progress_percent: int


class AnalyticsRead(BaseModel):
    start_date: date
    end_date: date
    project_id: UUID | None
    project_status_counts: dict[str, int]
    project_progress_distribution: dict[str, int]
    current_project_progress: list[ProjectProgressPoint]
    total_projects: int
    active_projects: int
    completed_projects: int
    task_status_counts: dict[str, int]
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    overdue_tasks: int
    blocked_tasks: int
    priority_counts: dict[str, int]
    total_activity: int
    completion_timeline: list[TrendPoint]
