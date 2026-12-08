from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.services.exports import (
    EXPORT_PAGE_MAX,
    export_analytics_report,
    export_project_report,
    export_workspace_rows,
)

router = APIRouter(prefix="/exports", tags=["exports"])


@router.get("/analytics", response_class=Response)
def export_analytics(
    days: int = Query(default=30, ge=7, le=90),
    grain: Literal["day", "week", "month"] = "day",
    project_id: UUID | None = None,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    if days not in {7, 30, 90}:
        raise HTTPException(status_code=422, detail="days must be 7, 30, or 90.")
    return export_analytics_report(session, user, days=days, grain=grain, project_id=project_id)


@router.get("/{resource}", response_class=Response)
def export_rows(
    resource: Literal["projects", "tasks", "activity"],
    file_format: Literal["json", "csv"] = Query(default="json", alias="format"),
    project_id: UUID | None = None,
    days: int | None = Query(default=None, ge=7, le=90),
    limit: int = Query(default=500, ge=1, le=EXPORT_PAGE_MAX),
    offset: int = Query(default=0, ge=0, le=1_000_000),
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    if resource == "projects" and project_id is not None:
        raise HTTPException(status_code=422, detail="Project filters are only supported for task and activity exports.")
    if resource != "activity" and days is not None:
        raise HTTPException(status_code=422, detail="The days filter is only supported for activity exports.")
    if days is not None and days not in {7, 30, 90}:
        raise HTTPException(status_code=422, detail="days must be 7, 30, or 90.")
    return export_workspace_rows(
        session,
        user,
        resource=resource,
        file_format=file_format,
        project_id=project_id,
        days=days,
        limit=limit,
        offset=offset,
    )


@router.get("/projects/{project_id}/report", response_class=Response)
def export_project_progress_report(
    project_id: UUID,
    file_format: Literal["json", "markdown"] = Query(default="markdown", alias="format"),
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return export_project_report(session, user, project_id, file_format)
