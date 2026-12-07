from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel, ConfigDict, HttpUrl, ValidationError

from app.core.config import Settings

API_VERSION = "2026-03-10"
API_ROOT = "https://api.github.com"


class GitHubError(RuntimeError):
    def __init__(self, message: str, *, status_code: int | None = None, retry_after: int | None = None):
        super().__init__(message)
        self.status_code = status_code
        self.retry_after = retry_after


@dataclass(frozen=True)
class GitHubTokens:
    access_token: str = field(repr=False)
    refresh_token: str | None = field(default=None, repr=False)
    expires_in: int | None = None
    refresh_token_expires_in: int | None = None


@dataclass(frozen=True)
class GitHubUser:
    login: str
    provider_user_id: str


@dataclass(frozen=True)
class GitHubRepository:
    provider_repository_id: str
    name: str
    full_name: str
    url: str
    default_branch: str | None
    visibility: str
    description: str | None = None
    primary_language: str | None = None
    provider_updated_at: datetime | None = None
    pushed_at: datetime | None = None


@dataclass(frozen=True)
class RepositoryPage:
    items: list[GitHubRepository]
    etag: str | None
    complete: bool
    not_modified: bool = False


@dataclass(frozen=True)
class GitHubRepositoryDetails:
    branches: list[dict]
    commits: list[dict]
    open_pull_requests: int
    closed_pull_requests: int
    open_issues: int | None
    closed_issues: int | None


class RepositoryPayload(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int | str
    name: str
    full_name: str
    html_url: HttpUrl
    default_branch: str | None = None
    private: bool
    visibility: str | None = None
    description: str | None = None
    language: str | None = None
    updated_at: datetime | None = None
    pushed_at: datetime | None = None

    def to_repository(self) -> GitHubRepository:
        return GitHubRepository(
            provider_repository_id=str(self.id),
            name=self.name[:200],
            full_name=self.full_name[:300],
            url=str(self.html_url),
            default_branch=self.default_branch[:255] if self.default_branch else None,
            visibility=(self.visibility or ("private" if self.private else "public"))[:20],
            description=self.description[:5000] if self.description else None,
            primary_language=self.language[:100] if self.language else None,
            provider_updated_at=self.updated_at,
            pushed_at=self.pushed_at,
        )


class GitHubClient(Protocol):
    def authorization_url(self, state: str) -> str: ...
    def exchange_code(self, code: str) -> GitHubTokens: ...
    def refresh_token(self, refresh_token: str) -> GitHubTokens: ...
    def get_user(self, access_token: str) -> GitHubUser: ...
    def list_repositories(self, access_token: str, etag: str | None = None) -> RepositoryPage: ...
    def repository_details(self, access_token: str, full_name: str) -> GitHubRepositoryDetails: ...
    def close(self) -> None: ...


class GitHubAPIClient:
    """GitHub App user-token flow and read-only REST client."""

    def __init__(self, settings: Settings, http_client: httpx.Client | None = None):
        self.settings = settings
        self.client = http_client or httpx.Client(timeout=httpx.Timeout(10.0, connect=4.0))
        self._owns_client = http_client is None

    def close(self) -> None:
        if self._owns_client:
            self.client.close()

    def authorization_url(self, state: str) -> str:
        if not self.settings.github_configured:
            raise GitHubError("GitHub is not configured. Set the GitHub App client, callback, and token encryption values.")
        query = urlencode({
            "client_id": self.settings.github_app_client_id,
            "redirect_uri": self.settings.github_app_callback_url,
            "state": state,
            "scope": "offline_access",
        })
        return f"https://github.com/login/oauth/authorize?{query}"

    def exchange_code(self, code: str) -> GitHubTokens:
        return self._post_tokens("https://github.com/login/oauth/access_token", {
            "client_id": self.settings.github_app_client_id,
            "client_secret": self._client_secret(),
            "code": code,
            "redirect_uri": self.settings.github_app_callback_url,
        })

    def refresh_token(self, refresh_token: str) -> GitHubTokens:
        return self._post_tokens("https://github.com/login/oauth/access_token", {
            "client_id": self.settings.github_app_client_id,
            "client_secret": self._client_secret(),
            "grant_type": "refresh_token",
            "refresh_token": refresh_token,
        })

    def _client_secret(self) -> str:
        if not self.settings.github_app_client_secret:
            raise GitHubError("GitHub is not configured.")
        return self.settings.github_app_client_secret.get_secret_value()

    def _post_tokens(self, url: str, payload: dict) -> GitHubTokens:
        try:
            response = self.client.post(url, data=payload, headers={"Accept": "application/json"})
        except httpx.TimeoutException as exc:
            raise GitHubError("GitHub authorization timed out.") from exc
        except httpx.HTTPError as exc:
            raise GitHubError("GitHub authorization could not be reached.") from exc
        if response.status_code >= 400:
            raise GitHubError("GitHub authorization failed. Try connecting again.", status_code=response.status_code)
        body = response.json()
        if body.get("error") or not body.get("access_token"):
            raise GitHubError("GitHub did not complete authorization. Review the GitHub App settings and try again.")
        return GitHubTokens(
            access_token=body["access_token"],
            refresh_token=body.get("refresh_token"),
            expires_in=_optional_int(body.get("expires_in")),
            refresh_token_expires_in=_optional_int(body.get("refresh_token_expires_in")),
        )

    def get_user(self, access_token: str) -> GitHubUser:
        body = self._get_json("/user", access_token)
        try:
            return GitHubUser(login=str(body["login"])[:100], provider_user_id=str(body["id"]))
        except (KeyError, TypeError) as exc:
            raise GitHubError("GitHub returned an invalid account response.") from exc

    def list_repositories(self, access_token: str, etag: str | None = None) -> RepositoryPage:
        url = f"{API_ROOT}/user/repos?affiliation=owner%2Ccollaborator%2Corganization_member&sort=updated&per_page=100&page=1"
        headers = self._api_headers(access_token)
        if etag:
            headers["If-None-Match"] = etag
        items: list[GitHubRepository] = []
        pages = 0
        current_etag = etag
        while url and pages < 20:
            response = self._get_response(url, headers)
            if response.status_code == 304:
                return RepositoryPage(items=[], etag=etag, complete=True, not_modified=True)
            if pages == 0:
                current_etag = response.headers.get("ETag") or etag
            try:
                raw_items = response.json()
                if not isinstance(raw_items, list):
                    raise TypeError
                for raw in raw_items:
                    try:
                        items.append(RepositoryPayload.model_validate(raw).to_repository())
                    except (ValidationError, TypeError, ValueError):
                        continue
            except (ValueError, TypeError) as exc:
                raise GitHubError("GitHub returned an invalid repository list.") from exc
            url = self._next_link(response.headers.get("Link"))
            pages += 1
        return RepositoryPage(items=items, etag=current_etag, complete=url is None)

    def repository_details(self, access_token: str, full_name: str) -> GitHubRepositoryDetails:
        owner, separator, name = full_name.partition("/")
        if not separator or not owner or not name or "/" in name:
            raise GitHubError("Repository identifier is invalid.")
        encoded = f"{httpx.URL('/').copy_with(path='/' + owner + '/' + name).raw_path.decode().lstrip('/')}"
        root = f"/repos/{encoded}"
        branches = self._get_json(f"{root}/branches?per_page=100", access_token)
        commits = self._get_json(f"{root}/commits?per_page=10", access_token)
        if not isinstance(branches, list) or not isinstance(commits, list):
            raise GitHubError("GitHub returned invalid repository details.")
        open_prs = self._count_paginated(f"{root}/pulls?state=open&per_page=1", access_token)
        closed_prs = self._count_paginated(f"{root}/pulls?state=closed&per_page=1", access_token)
        try:
            open_issues = self._issue_count(owner, name, "open", access_token)
            closed_issues = self._issue_count(owner, name, "closed", access_token)
        except GitHubError as exc:
            if exc.status_code in {403, 404}:
                open_issues = closed_issues = None
            else:
                raise
        return GitHubRepositoryDetails(
            branches=[_branch_summary(item) for item in branches[:100] if isinstance(item, dict)],
            commits=[_commit_summary(item) for item in commits[:10] if isinstance(item, dict)],
            open_pull_requests=open_prs,
            closed_pull_requests=closed_prs,
            open_issues=open_issues,
            closed_issues=closed_issues,
        )

    def _issue_count(self, owner: str, name: str, state: str, token: str) -> int:
        data = self._get_json(
            f"/search/issues?q=repo%3A{owner}%2F{name}+type%3Aissue+state%3A{state}&per_page=1",
            token,
        )
        if not isinstance(data, dict) or not isinstance(data.get("total_count"), int):
            raise GitHubError("GitHub returned an invalid issue summary.")
        return data["total_count"]

    def _count_paginated(self, url: str, token: str) -> int:
        response = self._get_response(f"{API_ROOT}{url}", self._api_headers(token))
        data = response.json()
        if not isinstance(data, list):
            raise GitHubError("GitHub returned an invalid pull request summary.")
        last = re.search(r"<([^>]+)>;\s*rel=\"last\"", response.headers.get("Link", ""))
        if last:
            query = httpx.URL(last.group(1)).params
            try:
                return int(query.get("page", len(data)))
            except (TypeError, ValueError):
                pass
        return len(data)

    def _get_json(self, path: str, token: str) -> dict | list:
        response = self._get_response(f"{API_ROOT}{path}" if path.startswith("/") else path, self._api_headers(token))
        try:
            return response.json()
        except ValueError as exc:
            raise GitHubError("GitHub returned an invalid API response.") from exc

    @staticmethod
    def _api_headers(token: str) -> dict[str, str]:
        return {
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "X-GitHub-Api-Version": API_VERSION,
            "User-Agent": "DevSphere",
        }

    def _get_response(self, url: str, headers: dict[str, str]) -> httpx.Response:
        for attempt in range(2):
            try:
                response = self.client.get(url, headers=headers)
            except httpx.TimeoutException as exc:
                if attempt == 0:
                    continue
                raise GitHubError("GitHub API request timed out.") from exc
            except httpx.HTTPError as exc:
                if attempt == 0:
                    continue
                raise GitHubError("GitHub API could not be reached.") from exc
            if response.status_code == 304:
                return response
            if response.status_code in {429, 403} and (
                response.status_code == 429 or response.headers.get("X-RateLimit-Remaining") == "0"
            ):
                retry_after = _optional_int(response.headers.get("Retry-After"))
                raise GitHubError("GitHub API rate limit reached. Wait and retry.", status_code=429, retry_after=retry_after)
            if response.status_code >= 400:
                if response.status_code in {502, 503, 504} and attempt == 0:
                    continue
                message = "GitHub authorization expired. Reconnect GitHub." if response.status_code == 401 else "GitHub could not provide this resource. Check the app permissions."
                raise GitHubError(message, status_code=response.status_code)
            return response
        raise GitHubError("GitHub API request failed.")

    @staticmethod
    def _next_link(link_header: str | None) -> str | None:
        if not link_header:
            return None
        match = re.search(r"<([^>]+)>;\s*rel=\"next\"", link_header)
        if not match:
            return None
        url = httpx.URL(match.group(1))
        if url.scheme != "https" or url.host != "api.github.com":
            raise GitHubError("GitHub returned an invalid pagination link.")
        return str(url)


class UnconfiguredGitHubClient:
    def authorization_url(self, state: str) -> str:
        raise GitHubError("GitHub is not configured. Set the GitHub App client, callback, and token encryption values.")

    def exchange_code(self, code: str) -> GitHubTokens:
        raise GitHubError("GitHub is not configured.")

    def refresh_token(self, refresh_token: str) -> GitHubTokens:
        raise GitHubError("GitHub is not configured.")

    def get_user(self, access_token: str) -> GitHubUser:
        raise GitHubError("GitHub is not configured.")

    def list_repositories(self, access_token: str, etag: str | None = None) -> RepositoryPage:
        raise GitHubError("GitHub is not configured.")

    def repository_details(self, access_token: str, full_name: str) -> GitHubRepositoryDetails:
        raise GitHubError("GitHub is not configured.")

    def close(self) -> None:
        return None


class MockGitHubClient:
    """Explicit deterministic adapter for isolated tests only."""

    def __init__(self, repositories: list[GitHubRepository] | None = None):
        self.repositories = repositories or []

    def authorization_url(self, state: str) -> str:
        if not state:
            raise ValueError("An OAuth state is required.")
        return f"https://github.test/authorize?state={state}"

    def exchange_code(self, code: str) -> GitHubTokens:
        if not code:
            raise ValueError("An authorization code is required.")
        return GitHubTokens(access_token="mock-access-token", refresh_token="mock-refresh-token", expires_in=3600, refresh_token_expires_in=86400)

    def refresh_token(self, refresh_token: str) -> GitHubTokens:
        if not refresh_token:
            raise ValueError("A refresh token is required.")
        return GitHubTokens(access_token="mock-refreshed-token", refresh_token="mock-next-refresh-token", expires_in=3600, refresh_token_expires_in=86400)

    def get_user(self, access_token: str) -> GitHubUser:
        if not access_token:
            raise ValueError("An access token is required.")
        return GitHubUser(login="test-user", provider_user_id="test-user-id")

    def list_repositories(self, access_token: str, etag: str | None = None) -> RepositoryPage:
        if not access_token:
            raise ValueError("An access token is required.")
        return RepositoryPage(items=self.repositories, etag=etag or '"mock-repositories"', complete=True)

    def repository_details(self, access_token: str, full_name: str) -> GitHubRepositoryDetails:
        if not access_token or not full_name:
            raise ValueError("An access token and repository name are required.")
        return GitHubRepositoryDetails([], [], 0, 0, 0, 0)

    def close(self) -> None:
        return None


def create_github_client(settings: Settings) -> GitHubClient:
    return GitHubAPIClient(settings) if settings.github_configured else UnconfiguredGitHubClient()


def _optional_int(value) -> int | None:
    try:
        result = int(value)
        return result if result >= 0 else None
    except (TypeError, ValueError):
        return None


def _branch_summary(item: dict) -> dict:
    commit = item.get("commit") if isinstance(item.get("commit"), dict) else {}
    return {"name": str(item.get("name", ""))[:255], "sha": str(commit.get("sha", ""))[:64]}


def _commit_summary(item: dict) -> dict:
    commit = item.get("commit") if isinstance(item.get("commit"), dict) else {}
    author = commit.get("author") if isinstance(commit.get("author"), dict) else {}
    return {
        "sha": str(item.get("sha", ""))[:64],
        "message": str(commit.get("message", ""))[:2000],
        "author": str(author.get("name", "Unknown"))[:200],
        "date": author.get("date"),
        "url": str(item.get("html_url", ""))[:2048],
    }
