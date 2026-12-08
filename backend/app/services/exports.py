import csv
import json
from datetime import UTC, date, datetime
from io import StringIO
from uuid import UUID

from fastapi import HTTPException, Response
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.repositories.exports import export_records, project_report_records
from app.repositories.projects import get_owned_project
from app.schemas.analytics import AnalyticsRead
from app.services.analytics import get_analytics

EXPORT_PAGE_MAX = 2000
_CSV_FIELDS = {
    "projects": ["id", "name", "description", "status", "tech_stack", "repository_url", "start_date", "target_date", "completed_at", "created_at", "updated_at"],
    "tasks": ["id", "project_id", "title", "description", "status", "priority", "due_date", "created_at", "updated_at"],
    "activity": ["id", "event_type", "entity_type", "entity_id", "metadata", "created_at"],
}


def export_workspace_rows(
    session: Session,
    user: UserIdentity,
    *,
    resource: str,
    file_format: str,
    project_id: UUID | None,
    days: int | None,
    limit: int,
    offset: int,
) -> Response:
    if file_format not in {"json", "csv"}:
        raise HTTPException(status_code=422, detail="Row exports support json or csv format.")
    if project_id is not None and resource in {"tasks", "activity"} and not get_owned_project(session, user.id, project_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    rows, total = export_records(
        session,
        user.id,
        resource=resource,
        project_id=project_id,
        days=days,
        limit=limit,
        offset=offset,
    )
    truncated = total > offset + len(rows)
    filename = f"devsphere-{resource}-{datetime.now(UTC).date().isoformat()}.{file_format}"
    if file_format == "json":
        content = json.dumps(
            {"resource": resource, "total": total, "limit": limit, "offset": offset, "items": rows},
            ensure_ascii=False,
            indent=2,
            default=_json_default,
        )
        media_type = "application/json"
    else:
        content = _csv_content(rows, resource)
        media_type = "text/csv; charset=utf-8"
    return _attachment(
        content,
        media_type,
        filename,
        {"X-Export-Total": str(total), "X-Export-Truncated": str(truncated).lower()},
    )


def export_analytics_report(
    session: Session,
    user: UserIdentity,
    *,
    days: int,
    grain: str,
    project_id: UUID | None,
) -> Response:
    report: AnalyticsRead = get_analytics(session, user, days=days, grain=grain, project_id=project_id)
    content = report.model_dump_json(indent=2)
    filename = f"devsphere-analytics-{days}d-{datetime.now(UTC).date().isoformat()}.json"
    return _attachment(content, "application/json", filename)


def export_project_report(session: Session, user: UserIdentity, project_id: UUID, file_format: str) -> Response:
    if file_format not in {"json", "markdown"}:
        raise HTTPException(status_code=422, detail="Project reports support json or markdown format.")
    project, tasks, task_count, overdue_count, task_status_counts = project_report_records(session, user.id, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    done = task_status_counts.get("done", 0)
    blocked = task_status_counts.get("blocked", 0)
    report_count = _project_activity_count(session, user.id, project_id)
    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "project": {
            "id": str(project.id),
            "name": project.name,
            "description": project.description,
            "status": project.status,
            "tech_stack": project.tech_stack,
            "repository_url": project.repository_url,
            "start_date": project.start_date,
            "target_date": project.target_date,
        },
        "task_summary": {
            "total": task_count,
            "included_in_report": len(tasks),
            "done": done,
            "blocked": blocked,
            "overdue": overdue_count,
            "progress_percent": round(done * 100 / task_count) if task_count else 0,
        },
        "recorded_activity_count": report_count,
        "tasks": [
            {
                "id": str(task.id),
                "title": task.title,
                "description": task.description,
                "status": task.status,
                "priority": task.priority,
                "due_date": task.due_date,
                "created_at": task.created_at,
                "updated_at": task.updated_at,
            }
            for task in tasks
        ],
    }
    if task_count > len(tasks):
        report["task_summary"]["truncated"] = True
    if file_format == "json":
        content = json.dumps(report, ensure_ascii=False, indent=2, default=_json_default)
        media_type = "application/json"
        extension = "json"
    else:
        content = _markdown_report(report, done, blocked, overdue_count, report_count)
        media_type = "text/markdown; charset=utf-8"
        extension = "md"
    return _attachment(content, media_type, f"devsphere-project-{project_id}-report.{extension}")


def _project_activity_count(session: Session, user_id: UUID, project_id: UUID) -> int:
    from sqlalchemy import func, or_, select

    from app.models.activity import Activity
    from app.models.task import Task

    project_tasks = select(Task.id).where(Task.user_id == user_id, Task.project_id == project_id)
    count = select(func.count()).select_from(Activity).where(
        Activity.user_id == user_id,
        or_(
            (Activity.related_entity_type == "project") & (Activity.related_entity_id == project_id),
            (Activity.related_entity_type == "task") & Activity.related_entity_id.in_(project_tasks),
        ),
    )
    return int(session.scalar(count) or 0)


def _csv_content(rows: list[dict], resource: str) -> str:
    output = StringIO(newline="")
    fields = list(rows[0]) if rows else _CSV_FIELDS[resource]
    writer = csv.DictWriter(output, fieldnames=fields, extrasaction="ignore", lineterminator="\r\n")
    writer.writeheader()
    for row in rows:
        writer.writerow({key: _csv_value(value) for key, value in row.items()})
    return output.getvalue()


def _csv_value(value) -> str:
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        value = json.dumps(value, ensure_ascii=False, default=_json_default)
    elif isinstance(value, (date, datetime)):
        value = value.isoformat()
    else:
        value = str(value)
    if value.lstrip(" \t\r\n")[:1] in {"=", "+", "-", "@"}:
        return "'" + value
    return value


def _json_default(value):
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    raise TypeError(f"Cannot serialize {type(value).__name__}.")


def _attachment(content: str, media_type: str, filename: str, extra_headers: dict[str, str] | None = None) -> Response:
    headers = {
        "Content-Disposition": f'attachment; filename="{filename}"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
    }
    headers.update(extra_headers or {})
    return Response(content=content, media_type=media_type, headers=headers)


def _markdown_report(report: dict, done: int, blocked: int, overdue: int, activity_count: int) -> str:
    project = report["project"]
    summary = report["task_summary"]
    lines = [
        f"# Project report: {_markdown_inline(project['name'])}",
        "",
        f"Generated: {report['generated_at']}",
        f"Status: {project['status']}",
        f"Progress: {summary['progress_percent']}% ({done} of {summary['total']} tasks complete)",
        f"Blocked tasks: {blocked}",
        f"Overdue tasks: {overdue}",
        f"Recorded activity events: {activity_count}",
        "",
        "## Project details",
        "",
        f"Description: {_markdown_inline(project['description'] or 'No description recorded.')}",
        f"Technology stack: {', '.join(_markdown_inline(item) for item in project['tech_stack']) or 'Not specified'}",
        f"Target date: {project['target_date'] or 'Not set'}",
        "",
        "## Tasks",
        "",
    ]
    if not report["tasks"]:
        lines.append("No tasks are recorded for this project.")
    else:
        lines.extend(
            f"- **{_markdown_inline(task['status'])} · {_markdown_inline(task['priority'])}** {_markdown_inline(task['title'])}"
            + (f" — due {task['due_date']}" if task["due_date"] else "")
            for task in report["tasks"]
        )
    if summary.get("truncated"):
        lines.extend(["", "Only the first 2,000 tasks are included. Export the task dataset in pages for the full list."])
    return "\n".join(lines) + "\n"


def _markdown_inline(value: str) -> str:
    return " ".join(str(value).replace("`", "'").split())
