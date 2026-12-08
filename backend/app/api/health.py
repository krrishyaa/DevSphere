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
        "github": "configured" if settings.github_configured else "disabled",
        "github_webhook": "configured" if settings.github_webhook_configured else "disabled",
        "gemini": "configured" if settings.gemini_configured else "disabled",
    }
