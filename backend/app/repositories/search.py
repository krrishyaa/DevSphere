from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.models.activity import Activity
from app.models.integration import Repository
from app.models.project import Project
from app.models.task import Task


def search_user_records(session: Session, user_id, query: str, per_category: int = 8) -> dict[str, list[dict]]:
    dialect = session.get_bind().dialect.name
    project_match = _matches(dialect, query, Project.name, Project.description)
    task_match = _matches(dialect, query, Task.title, Task.description)
    repo_match = _matches(dialect, query, Repository.full_name, Repository.description, Repository.primary_language)
    activity_match = _matches(dialect, query, Activity.event_type, cast(Activity.event_metadata, String))

    projects = session.scalars(select(Project).where(Project.user_id == user_id, project_match)
        .order_by(Project.updated_at.desc(), Project.id).limit(per_category)).all()
    tasks = session.scalars(select(Task).where(Task.user_id == user_id, task_match)
        .order_by(Task.updated_at.desc(), Task.id).limit(per_category)).all()
    repositories = session.scalars(select(Repository).where(Repository.user_id == user_id, repo_match)
        .order_by(Repository.provider_updated_at.desc().nullslast(), Repository.full_name).limit(per_category)).all()
    activities = session.scalars(select(Activity).where(Activity.user_id == user_id, activity_match)
        .order_by(Activity.created_at.desc(), Activity.id).limit(per_category)).all()
    return {
        "project": [{
            "category": "project", "id": item.id, "title": item.name,
            "preview": (item.description or "Project").strip()[:240], "subtitle": item.status,
            "url": f"/projects/{item.id}", "updated_at": item.updated_at,
        } for item in projects],
        "task": [{
            "category": "task", "id": item.id, "title": item.title,
            "preview": (item.description or "Task").strip()[:240], "subtitle": f"{item.status} · {item.priority}",
            "url": f"/tasks?task_id={item.id}", "updated_at": item.updated_at,
        } for item in tasks],
        "repository": [{
            "category": "repository", "id": item.id, "title": item.full_name,
            "preview": (item.description or "GitHub repository").strip()[:240], "subtitle": item.visibility,
            "url": f"/integrations?repository_id={item.id}", "updated_at": item.provider_updated_at or item.synced_at,
        } for item in repositories],
        "activity": [{
            "category": "activity", "id": item.id, "title": _humanize_event(item.event_type),
            "preview": _activity_preview(item.event_metadata), "subtitle": item.related_entity_type,
            "url": f"/activity?activity_id={item.id}", "updated_at": item.created_at,
        } for item in activities],
    }


def _matches(dialect: str, query: str, *columns):
    if dialect == "postgresql":
        joined = func.concat_ws(" ", *columns)
        return func.to_tsvector("english", joined).op("@@")(func.websearch_to_tsquery("english", query))
    pattern = f"%{query}%"
    return or_(*(column.ilike(pattern) for column in columns))


def _humanize_event(value: str) -> str:
    return value.replace("_", " ").capitalize()


def _activity_preview(metadata: dict) -> str:
    for key in ("name", "title", "status"):
        if metadata.get(key):
            return str(metadata[key])[:240]
    return "Workspace activity"
