from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate
from app.services.productivity import record_recent_access
from app.services.projects import (
    archive_project,
    create_project,
    delete_project,
    get_project,
    list_projects,
    update_project,
)

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[ProjectRead])
def get_projects(
    q: str | None = Query(default=None, max_length=120),
    status_filter: Literal["planning", "active", "on_hold", "completed", "archived"] | None = Query(default=None, alias="status"),
    sort: Literal["updated", "name", "start_date"] = "updated",
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return list_projects(session, user, q=q, status_filter=status_filter, sort=sort)


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def post_project(payload: ProjectCreate, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return create_project(session, user, payload)


@router.get("/{project_id}", response_model=ProjectRead)
def get_project_detail(project_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    project = get_project(session, user, project_id)
    record_recent_access(session, user, "project", project_id)
    return project


@router.patch("/{project_id}", response_model=ProjectRead)
def patch_project(project_id: UUID, payload: ProjectUpdate, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return update_project(session, user, project_id, payload)


@router.post("/{project_id}/archive", response_model=ProjectRead)
def post_archive(project_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return archive_project(session, user, project_id)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_project(project_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)) -> Response:
    delete_project(session, user, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
