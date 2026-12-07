from datetime import datetime
from uuid import UUID

from pydantic import Field, HttpUrl, field_validator

from app.schemas.common import ReadModel


class ProfileRead(ReadModel):
    id: UUID
    email: str | None
    display_name: str
    avatar_url: str | None
    created_at: datetime
    updated_at: datetime


class ProfileUpdate(ReadModel):
    display_name: str = Field(min_length=1, max_length=120)
    avatar_url: HttpUrl | None = None

    @field_validator("display_name")
    @classmethod
    def clean_display_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Display name cannot be blank.")
        return normalized


class PreferenceRead(ReadModel):
    theme: str
    updated_at: datetime


class PreferenceUpdate(ReadModel):
    theme: str = Field(pattern="^(system|light|dark)$")
