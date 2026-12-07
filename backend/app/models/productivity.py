from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.profile import utc_now


class RecentAccess(Base):
    __tablename__ = "recent_accesses"
    __table_args__ = (
        CheckConstraint("entity_type IN ('project', 'task')", name="valid_entity_type"),
        Index("ix_recent_access_user_at", "user_id", "accessed_at"),
        Index("ix_recent_access_user_entity", "user_id", "entity_type", "entity_id", unique=True),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    entity_type: Mapped[str] = mapped_column(String(20))
    entity_id: Mapped[UUID] = mapped_column(Uuid)
    accessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)
