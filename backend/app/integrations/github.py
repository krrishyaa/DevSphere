from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class GitHubRepository:
    provider_repository_id: str
    name: str
    full_name: str
    url: str
    default_branch: str | None
    visibility: str


class GitHubClient(Protocol):
    def list_repositories(self, installation_token: str) -> list[GitHubRepository]: ...


class UnconfiguredGitHubClient:
    def list_repositories(self, installation_token: str) -> list[GitHubRepository]:
        raise RuntimeError("GitHub App credentials and installation authorization are not configured.")


class MockGitHubClient:
    """Deterministic test adapter; never selected for a real application request."""

    def list_repositories(self, installation_token: str) -> list[GitHubRepository]:
        if not installation_token:
            raise ValueError("An installation token is required.")
        return []
