from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.integration import Integration


def get_user_integration(session: Session, user_id: UUID, provider: str) -> Integration | None:
    return session.scalar(select(Integration).where(Integration.user_id == user_id, Integration.provider == provider))
