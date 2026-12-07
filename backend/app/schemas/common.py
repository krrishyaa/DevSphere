from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ReadModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ActivityRead(ReadModel):
    id: UUID
    event_type: str
    related_entity_type: str | None
    related_entity_id: UUID | None
    event_metadata: dict
    created_at: datetime


class Page(BaseModel):
    items: list[ActivityRead]
    limit: int
    offset: int
