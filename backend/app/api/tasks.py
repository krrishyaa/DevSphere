from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.task import TaskCreate, TaskRead, TaskUpdate
from app.services.productivity import record_recent_access
from app.services.tasks import create_task, delete_task, get_task, list_tasks, update_task

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskRead])
def get_tasks(
    q: str | None = Query(default=None, max_length=180),
    status_filter: Literal["todo", "in_progress", "done", "blocked"] | None = Query(default=None, alias="status"),
    priority: Literal["low", "medium", "high", "critical"] | None = None,
    project_id: UUID | None = None,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return list_tasks(session, user, q=q, status_filter=status_filter, priority=priority, project_id=project_id)


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def post_task(payload: TaskCreate, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return create_task(session, user, payload)


@router.get("/{task_id}", response_model=TaskRead)
def get_task_detail(task_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    task = get_task(session, user, task_id)
    record_recent_access(session, user, "task", task_id)
    return task


@router.patch("/{task_id}", response_model=TaskRead)
def patch_task(task_id: UUID, payload: TaskUpdate, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return update_task(session, user, task_id, payload)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_task(task_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)) -> Response:
    delete_task(session, user, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
