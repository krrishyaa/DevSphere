from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.services.integrations import list_integrations

router = APIRouter(prefix="/integrations", tags=["integrations"])


@router.get("")
def get_integrations(
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    return list_integrations(session, user, settings)


@router.get("/github/repositories")
def get_github_repositories(user: UserIdentity = Depends(get_current_user)):
    raise HTTPException(status_code=503, detail="GitHub repository access is unavailable until a GitHub App is configured and this account authorizes an installation.")
