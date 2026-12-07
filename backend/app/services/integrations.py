from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.core.config import Settings
from app.repositories.integrations import get_user_integration
from app.repositories.profiles import ensure_profile


def list_integrations(session: Session, user: UserIdentity, settings: Settings) -> list[dict]:
    ensure_profile(session, user)
    github = get_user_integration(session, user.id, "github")
    session.commit()
    connected = bool(github and github.status == "connected")
    return [{
        "provider": "github",
        "status": "connected" if connected else "disconnected",
        "configured": bool(settings.github_app_id and settings.github_app_private_key_path),
        "connected": connected,
        "message": None if connected else "GitHub is disconnected. Configure a GitHub App and authorize an installation to connect repositories.",
    }]
