from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.notifications import NotificationPage, NotificationRead
from app.services.notifications import get_notifications, mark_all_read, mark_notification_read

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationPage)
def read_notifications(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=100_000),
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return get_notifications(session, user, limit=limit, offset=offset)


@router.post("/read-all")
def read_all_notifications(user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return {"updated": mark_all_read(session, user)}


@router.post("/{notification_id}/read", response_model=NotificationRead)
def read_notification(notification_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return mark_notification_read(session, user, notification_id)
