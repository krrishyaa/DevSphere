from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, field_validator

from app.schemas.common import ReadModel


class AssistantChatRequest(ReadModel):
    message: str = Field(min_length=1, max_length=3000)
    project_id: UUID | None = None
    conversation_id: UUID | None = None

    @field_validator("message")
    @classmethod
    def clean_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank.")
        return value


class AssistantChatResponse(ReadModel):
    conversation_id: UUID
    answer: str
    created_at: datetime
    ai_generated: bool = True


class ConversationSummary(ReadModel):
    id: UUID
    project_id: UUID | None
    title: str
    created_at: datetime
    updated_at: datetime


class AssistantMessageRead(ReadModel):
    id: UUID
    role: Literal["user", "assistant"]
    content: str
    created_at: datetime


class ConversationDetail(ConversationSummary):
    messages: list[AssistantMessageRead]


class TaskSuggestion(ReadModel):
    title: str = Field(min_length=1, max_length=180)
    description: str | None = Field(default=None, max_length=2000)
    priority: Literal["low", "medium", "high", "critical"] = "medium"


class TaskSuggestionsRequest(ReadModel):
    project_id: UUID
    goal: str = Field(min_length=1, max_length=2000)

    @field_validator("goal")
    @classmethod
    def clean_goal(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Goal cannot be blank.")
        return value


class TaskSuggestionsResponse(ReadModel):
    suggestions: list[TaskSuggestion] = Field(max_length=10)
    ai_generated: bool = True


class ProjectInsightRequest(ReadModel):
    project_id: UUID


class ProjectInsightResponse(ReadModel):
    project_id: UUID
    analysis: str
    generated_at: datetime
    stalled: bool
    days_since_activity: int
    overdue_tasks: int
    blocked_tasks: int
    completed_tasks_this_week: int
    ai_generated: bool = True
