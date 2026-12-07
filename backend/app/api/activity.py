from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.common import ActivityRead, Page
from app.services.activity import list_activity

router = APIRouter(prefix="/activity", tags=["activity"])


@router.get("", response_model=Page)
def get_activity(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    period: Literal["all", "week", "month"] = "all",
    project_id: UUID | None = None,
    activity_id: UUID | None = None,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    items = list_activity(session, user, limit=limit, offset=offset, period=period, project_id=project_id, activity_id=activity_id)
    return Page(items=[ActivityRead.model_validate(item) for item in items], limit=limit, offset=offset)
