from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, HttpUrl, field_validator, model_validator

from app.schemas.common import ReadModel

ProjectStatus = Literal["planning", "active", "on_hold", "completed", "archived"]


class ProjectCreate(ReadModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=5000)
    status: ProjectStatus = "planning"
    tech_stack: list[str] = Field(default_factory=list, max_length=20)
    repository_url: HttpUrl | None = None
    start_date: date | None = None
    target_date: date | None = None

    @field_validator("tech_stack")
    @classmethod
    def clean_tech_stack(cls, values: list[str]) -> list[str]:
        normalized = [value.strip()[:40] for value in values if value.strip()]
        if len(set(normalized)) != len(normalized):
            return list(dict.fromkeys(normalized))
        return normalized

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Project name cannot be blank.")
        return normalized

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.start_date and self.target_date and self.target_date < self.start_date:
            raise ValueError("Target date must be on or after the start date.")
        return self


class ProjectUpdate(ReadModel):
    name: str = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=5000)
    status: ProjectStatus = None
    tech_stack: list[str] = Field(default=None, max_length=20)
    repository_url: HttpUrl | None = None
    start_date: date | None = None
    target_date: date | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Project name cannot be blank.")
        return normalized

    @field_validator("tech_stack")
    @classmethod
    def clean_tech_stack(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return values
        return list(dict.fromkeys(value.strip()[:40] for value in values if value.strip()))


class ProjectRead(ReadModel):
    id: UUID
    user_id: UUID
    name: str
    description: str | None
    status: str
    tech_stack: list[str]
    repository_url: str | None
    start_date: date | None
    target_date: date | None
    created_at: datetime
    updated_at: datetime
