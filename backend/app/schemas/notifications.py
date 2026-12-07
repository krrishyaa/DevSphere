from datetime import datetime
from uuid import UUID

from app.schemas.common import ReadModel


class NotificationRead(ReadModel):
    id: UUID
    notification_type: str
    title: str
    message: str
    entity_type: str | None
    entity_id: UUID | None
    read_at: datetime | None
    created_at: datetime


class NotificationPage(ReadModel):
    items: list[NotificationRead]
    limit: int
    offset: int
    unread_count: int
