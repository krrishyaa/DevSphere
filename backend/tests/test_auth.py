from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import SecretStr, ValidationError

from app.core import auth, config
from app.core.config import Settings
from app.integrations.github import MockGitHubClient, UnconfiguredGitHubClient


def test_jwt_signature_issuer_audience_and_identity(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    identity_id = uuid4()
    issuer = "https://workspace.supabase.co/auth/v1"
    token = jwt.encode({
        "sub": str(identity_id),
        "iss": issuer,
        "aud": "authenticated",
        "iat": datetime.now(UTC),
        "exp": datetime.now(UTC) + timedelta(minutes=5),
        "email": "owner@example.test",
        "user_metadata": {"full_name": "Workspace Owner"},
    }, private_key, algorithm="RS256")

    class FakeJwksClient:
        def get_signing_key_from_jwt(self, _token):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr(auth, "_jwks_client", lambda _url: FakeJwksClient())
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", supabase_url="https://workspace.supabase.co")
    identity = auth.get_current_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials=token), settings)
    assert identity.id == identity_id
    assert identity.email == "owner@example.test"
    assert identity.display_name == "Workspace Owner"


def test_jwt_accepts_supabase_clock_skew_without_extending_expiry(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    identity_id = uuid4()
    issuer = "https://workspace.supabase.co/auth/v1"

    class FakeJwksClient:
        def get_signing_key_from_jwt(self, _token):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr(auth, "_jwks_client", lambda _url: FakeJwksClient())
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", supabase_url="https://workspace.supabase.co")
    now = datetime.now(UTC)

    future_iat_token = jwt.encode({
        "sub": str(identity_id),
        "iss": issuer,
        "aud": "authenticated",
        "iat": now + timedelta(minutes=4),
        "exp": now + timedelta(minutes=10),
    }, private_key, algorithm="RS256")
    identity = auth.get_current_user(
        HTTPAuthorizationCredentials(scheme="Bearer", credentials=future_iat_token), settings
    )
    assert identity.id == identity_id

    expired_token = jwt.encode({
        "sub": str(identity_id),
        "iss": issuer,
        "aud": "authenticated",
        "iat": now - timedelta(minutes=1),
        "exp": now - timedelta(seconds=1),
    }, private_key, algorithm="RS256")
    with pytest.raises(HTTPException) as result:
        auth.get_current_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials=expired_token), settings)
    assert result.value.status_code == 401


def test_jwt_rejects_iat_outside_clock_skew_limit(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    issuer = "https://workspace.supabase.co/auth/v1"
    token = jwt.encode({
        "sub": str(uuid4()),
        "iss": issuer,
        "aud": "authenticated",
        "iat": datetime.now(UTC) + timedelta(minutes=6),
        "exp": datetime.now(UTC) + timedelta(minutes=10),
    }, private_key, algorithm="RS256")

    class FakeJwksClient:
        def get_signing_key_from_jwt(self, _token):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr(auth, "_jwks_client", lambda _url: FakeJwksClient())
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", supabase_url="https://workspace.supabase.co")
    with pytest.raises(HTTPException) as result:
        auth.get_current_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials=token), settings)
    assert result.value.status_code == 401


def test_authentication_disabled_reports_setup_instructions():
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:")
    token = HTTPAuthorizationCredentials(scheme="Bearer", credentials="token")
    with pytest.raises(HTTPException) as result:
        auth.get_current_user(token, settings)
    assert result.value.status_code == 503
    assert "SUPABASE_URL" in result.value.detail
    assert "VITE_SUPABASE_PUBLISHABLE_KEY" in result.value.detail


def test_invalid_optional_supabase_url_disables_auth_without_blocking_database():
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:", supabase_url="not-a-url")
    assert settings.supabase_url is None


def test_missing_database_url_stops_backend_with_setup_guidance(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    config.get_settings.cache_clear()
    with pytest.raises(RuntimeError) as result:
        config.get_settings()
    assert "DATABASE_URL" in str(result.value)
    assert "backend/.env.example" in str(result.value)


def test_production_configuration_rejects_wildcard_and_insecure_origins():
    common = {
        "app_env": "production",
        "database_url": "postgresql+psycopg://app:secret@db.example.test:5432/devsphere?sslmode=require",
        "supabase_url": "https://workspace.supabase.co",
        "cors_origins": "https://devsphere.example.test",
        "frontend_app_url": "https://devsphere.example.test",
    }
    settings = Settings(**common)
    assert settings.allowed_origins == ["https://devsphere.example.test"]
    with pytest.raises(ValidationError, match="wildcard origins are not allowed"):
        Settings(**{**common, "cors_origins": "*"})
    with pytest.raises(ValidationError, match="must use HTTPS in production"):
        Settings(**{**common, "cors_origins": "http://devsphere.example.test"})
    with pytest.raises(ValidationError, match="CORS_ORIGINS entries must be origins"):
        Settings(**{**common, "cors_origins": "https://user:pass@devsphere.example.test"})
    with pytest.raises(ValidationError, match="SUPABASE_URL must use HTTPS"):
        Settings(**{**common, "supabase_url": "http://workspace.supabase.co"})
    with pytest.raises(ValidationError, match="SUPABASE_URL is required in production"):
        Settings(**{**common, "supabase_url": "https://user:pass@workspace.supabase.co"})


def test_local_defaults_allow_both_vite_loopback_origins():
    settings = Settings(app_env="test", database_url="sqlite+pysqlite:///:memory:")

    assert settings.allowed_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]


def test_production_missing_auth_configuration_names_exact_variable(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://app:secret@db.example.test:5432/devsphere?sslmode=require")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.setenv("CORS_ORIGINS", "https://devsphere.example.test")
    monkeypatch.setenv("FRONTEND_APP_URL", "https://devsphere.example.test")
    config.get_settings.cache_clear()
    with pytest.raises(RuntimeError, match="SUPABASE_URL"):
        config.get_settings()
    config.get_settings.cache_clear()


def test_github_webhook_is_separately_optional():
    settings = Settings(
        app_env="test",
        database_url="sqlite+pysqlite:///:memory:",
        github_webhook_secret=SecretStr("test-only-secret"),
    )
    assert settings.github_webhook_configured is True


def test_github_adapters_are_explicit_and_never_fake_a_connection():
    assert MockGitHubClient().list_repositories("test-only-token").items == []
    with pytest.raises(ValueError):
        MockGitHubClient().list_repositories("")
    with pytest.raises(RuntimeError, match="not configured"):
        UnconfiguredGitHubClient().list_repositories("")
