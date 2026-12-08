from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class IntegrationStatus(BaseModel):
    provider: str
    status: str
    configured: bool
    connected: bool
    github_login: str | None = None
    last_synced_at: datetime | None = None
    sync_status: str | None = None
    sync_error: str | None = None
    message: str | None = None
    webhook_configured: bool | None = None


class GitHubConnectResponse(BaseModel):
    authorization_url: str


class RepositoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    provider_repository_id: str
    name: str
    full_name: str
    url: str
    default_branch: str | None
    visibility: str
    description: str | None
    primary_language: str | None
    provider_updated_at: datetime | None
    pushed_at: datetime | None
    synced_at: datetime | None


class RepositoryPage(BaseModel):
    items: list[RepositoryRead]
    limit: int
    offset: int
    sync_status: str
    last_synced_at: datetime | None
    total: int


class GitHubSyncResult(BaseModel):
    synchronized: int
    changed: int
    complete: bool
    last_synced_at: datetime
    status: str


class BranchRead(BaseModel):
    name: str
    sha: str


class CommitRead(BaseModel):
    sha: str
    message: str
    author: str
    date: datetime | None = None
    url: str


class RepositoryDetails(BaseModel):
    repository: RepositoryRead
    branches: list[BranchRead]
    commits: list[CommitRead]
    open_pull_requests: int
    closed_pull_requests: int
    open_issues: int | None
    closed_issues: int | None
    cached: bool


class ProjectRepositoryLink(BaseModel):
    repository_id: UUID
