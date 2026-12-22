from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.repositories.activity import recent_user_activity
from app.repositories.dashboard import get_dashboard_data
from app.repositories.profiles import ensure_profile
from app.schemas.common import ActivityRead
from app.schemas.dashboard import DashboardRead, ProjectProgress
from app.schemas.project import ProjectRead
from app.schemas.task import TaskRead


def get_dashboard(session: Session, user: UserIdentity) -> DashboardRead:
    ensure_profile(session, user)
    data = get_dashboard_data(session, user.id)
    recent_activity = recent_user_activity(session, user.id, 6)
    result = DashboardRead(
        **{key: data[key] for key in ("total_projects", "active_projects", "completed_projects", "pending_tasks")},
        recent_projects=[ProjectRead.model_validate(project) for project in data["recent_projects"]],
        project_progress=[
            ProjectProgress.model_validate({
                **ProjectRead.model_validate(item["project"]).model_dump(),
                "total_tasks": item["total_tasks"],
                "completed_tasks": item["completed_tasks"],
                "progress_percent": round(item["completed_tasks"] * 100 / item["total_tasks"])
                if item["total_tasks"] else 0,
            })
            for item in data["project_progress"]
        ],
        recent_activity=[ActivityRead.model_validate(item) for item in recent_activity],
        focus_tasks=[TaskRead.model_validate(task) for task in data["focus_tasks"]],
    )
    session.commit()
    return result
