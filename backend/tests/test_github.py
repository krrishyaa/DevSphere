from datetime import UTC, datetime

import httpx
import pytest
from cryptography.fernet import Fernet
from pydantic import SecretStr

from app.core.config import Settings
from app.integrations.github import GitHubAPIClient, GitHubError


def settings() -> Settings:
    return Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
        github_app_client_id="client-id",
        github_app_client_secret=SecretStr("client-secret"),
        github_app_callback_url="http://localhost:8000/api/v1/integrations/github/callback",
        github_token_encryption_key=SecretStr(Fernet.generate_key().decode()),
    )


def test_github_user_repository_pagination_and_validation():
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        assert request.headers["Authorization"] == "Bearer private-test-token"
        assert request.headers["X-GitHub-Api-Version"] == "2026-03-10"
        if request.url.params.get("page") == "1":
            return httpx.Response(200, headers={
                "ETag": 'W/"repo-list"',
                "Link": '<https://api.github.com/user/repos?per_page=100&page=2>; rel="next"',
            }, json=[{
                "id": 123,
                "name": "compiler",
                "full_name": "owner/compiler",
                "html_url": "https://github.com/owner/compiler",
                "private": True,
                "visibility": "private",
                "description": "Compiler project",
                "language": "Rust",
                "default_branch": "main",
                "updated_at": "2026-12-01T12:30:00Z",
            }])
        return httpx.Response(200, json=[])

    transport = httpx.Client(transport=httpx.MockTransport(handler))
    client = GitHubAPIClient(settings(), transport)
    result = client.list_repositories("private-test-token")
    assert len(calls) == 2
    assert result.complete is True
    assert result.etag == 'W/"repo-list"'
    assert result.items[0].visibility == "private"
    assert result.items[0].primary_language == "Rust"
    assert result.items[0].provider_updated_at == datetime(2026, 12, 1, 12, 30, tzinfo=UTC)
    transport.close()


def test_github_api_rate_limit_is_reported_without_response_body():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(403, headers={"X-RateLimit-Remaining": "0", "Retry-After": "30"}, json={"message": "sensitive proxy detail"})

    transport = httpx.Client(transport=httpx.MockTransport(handler))
    client = GitHubAPIClient(settings(), transport)
    with pytest.raises(GitHubError) as result:
        client.get_user("private-test-token")
    assert result.value.status_code == 429
    assert result.value.retry_after == 30
    assert "sensitive proxy detail" not in str(result.value)
    transport.close()


def test_github_pagination_rejects_non_github_host():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, headers={"Link": '<https://attacker.example/repo>; rel="next"'}, json=[])

    transport = httpx.Client(transport=httpx.MockTransport(handler))
    client = GitHubAPIClient(settings(), transport)
    with pytest.raises(GitHubError, match="invalid pagination link"):
        client.list_repositories("private-test-token")
    transport.close()


def test_github_oauth_tokens_are_parsed_without_echoing_secrets():
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.host == "github.com"
        assert request.headers["Accept"] == "application/json"
        return httpx.Response(200, json={
            "access_token": "ghu-test-access",
            "refresh_token": "ghr-test-refresh",
            "expires_in": 28800,
            "refresh_token_expires_in": 15897600,
        })

    transport = httpx.Client(transport=httpx.MockTransport(handler))
    client = GitHubAPIClient(settings(), transport)
    tokens = client.exchange_code("temporary-code")
    assert tokens.expires_in == 28800
    assert tokens.refresh_token_expires_in == 15897600
    assert "ghu-test-access" not in repr(tokens)
    transport.close()
