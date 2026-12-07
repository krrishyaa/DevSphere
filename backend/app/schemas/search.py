from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class SearchHit(BaseModel):
    category: Literal["project", "task", "repository", "activity"]
    id: UUID
    title: str
    preview: str
    subtitle: str | None
    url: str
    updated_at: datetime | None


class SearchGroup(BaseModel):
    category: Literal["project", "task", "repository", "activity"]
    items: list[SearchHit]


class SearchResponse(BaseModel):
    query: str
    total: int
    groups: list[SearchGroup]
