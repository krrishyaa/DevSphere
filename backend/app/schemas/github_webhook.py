from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class WebhookInstallationAccount(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int | str


class WebhookInstallation(BaseModel):
    model_config = ConfigDict(extra="ignore")

    account: WebhookInstallationAccount | None = None


class WebhookRepository(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int | str
    updated_at: datetime | None = None
    pushed_at: datetime | None = None


class GitHubWebhookPayload(BaseModel):
    model_config = ConfigDict(extra="ignore")

    action: str | None = Field(default=None, max_length=40)
    repository: WebhookRepository | None = None
    installation: WebhookInstallation | None = None
    ref: str | None = Field(default=None, max_length=300)
    commits: list[dict[str, Any]] = Field(default_factory=list, max_length=500)
