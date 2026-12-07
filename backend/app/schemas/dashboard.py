from pydantic import BaseModel

from app.schemas.common import ActivityRead
from app.schemas.project import ProjectRead


class ProjectProgress(ProjectRead):
    completed_tasks: int
    total_tasks: int
    progress_percent: int


class DashboardRead(BaseModel):
    total_projects: int
    active_projects: int
    completed_projects: int
    pending_tasks: int
    recent_projects: list[ProjectRead]
    project_progress: list[ProjectProgress]
    recent_activity: list[ActivityRead]
