from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db

router = APIRouter(tags=["health"])


@router.get("/health/live")
def liveness(settings: Settings = Depends(get_settings)) -> dict:
    return {"status": "ok", "service": settings.app_name}


@router.get("/health/ready")
def readiness(session: Session = Depends(get_db), settings: Settings = Depends(get_settings)) -> dict:
    session.execute(text("SELECT 1"))
    return {
        "status": "ready",
        "database": "connected",
        "authentication": "configured" if settings.supabase_url else "disabled",
        "github": "configured" if settings.github_app_id and settings.github_app_private_key_path else "disconnected",
    }
