from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.analytics import AnalyticsRead
from app.services.analytics import get_analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("", response_model=AnalyticsRead)
def read_analytics(
    days: int = Query(default=30, ge=7, le=90),
    grain: Literal["day", "week", "month"] = "day",
    project_id: UUID | None = None,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    if days not in {7, 30, 90}:
        raise HTTPException(status_code=422, detail="days must be 7, 30, or 90.")
    return get_analytics(session, user, days=days, grain=grain, project_id=project_id)
