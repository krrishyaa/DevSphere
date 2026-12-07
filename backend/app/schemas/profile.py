from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, HttpUrl, field_validator, model_validator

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
    theme: Literal["system", "light", "dark"]
    notifications_enabled: bool
    task_due_reminders: bool
    project_milestone_reminders: bool
    updated_at: datetime


class PreferenceUpdate(ReadModel):
    theme: Literal["system", "light", "dark"] | None = None
    notifications_enabled: bool | None = None
    task_due_reminders: bool | None = None
    project_milestone_reminders: bool | None = None

    @model_validator(mode="after")
    def require_preference(self):
        if not any(value is not None for value in self.model_dump().values()):
            raise ValueError("At least one preference must be provided.")
        return self
