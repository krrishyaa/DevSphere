from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.productivity import RecentAccessRead
from app.services.productivity import get_recent_access

router = APIRouter(prefix="/recent-access", tags=["productivity"])


@router.get("", response_model=list[RecentAccessRead])
def read_recent_access(user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return get_recent_access(session, user)
