from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.dashboard import DashboardRead
from app.services.dashboard import get_dashboard as build_dashboard

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardRead)
def get_dashboard(user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return build_dashboard(session, user)
