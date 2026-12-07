from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class RecentAccessRead(BaseModel):
    entity_type: Literal["project", "task"]
    entity_id: UUID
    title: str
    url: str
    accessed_at: datetime
