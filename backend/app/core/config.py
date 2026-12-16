import os
from functools import lru_cache
from typing import Any
from urllib.parse import parse_qs, urlsplit

from cryptography.fernet import Fernet
from pydantic import Field, SecretStr, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    def __init__(self, **values: Any):
        # Tests must not inherit developer credentials from backend/.env.
        # Runtime environments still load .env normally.
        if values.get("app_env") in {"test", "production"} or os.getenv("APP_ENV") in {"test", "production"}:
            values.setdefault("_env_file", None)
        super().__init__(**values)

    app_env: str = "development"
    app_name: str = "DevSphere API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = Field(min_length=1)
    supabase_url: str | None = None
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    log_level: str = "INFO"
    github_app_client_id: str | None = None
    github_app_client_secret: SecretStr | None = None
    github_app_callback_url: str | None = None
    github_token_encryption_key: SecretStr | None = None
    github_webhook_secret: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-2.5-flash"
    frontend_app_url: str = "http://localhost:5173"

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_postgres_driver(cls, value):
        if isinstance(value, str):
            if value.startswith("postgresql://"):
                return value.replace("postgresql://", "postgresql+psycopg://", 1)
            if value.startswith("postgres://"):
                return value.replace("postgres://", "postgresql+psycopg://", 1)
        return value

    @field_validator("supabase_url", mode="before")
    @classmethod
    def discard_template_supabase_url(cls, value):
        if not isinstance(value, str) or not value.strip() or "your-project" in value.lower():
            return None
        parsed = urlsplit(value.strip())
        if (
            parsed.scheme not in {"https", "http"}
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
        ):
            return None
        return value.strip()

    @field_validator("frontend_app_url")
    @classmethod
    def validate_frontend_app_url(cls, value: str) -> str:
        parsed = urlsplit(value.strip())
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError("FRONTEND_APP_URL must be an origin without a path, query, or fragment.")
        return value.strip().rstrip("/")

    @field_validator("github_app_callback_url")
    @classmethod
    def validate_github_callback_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parsed = urlsplit(value)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
            raise ValueError("GITHUB_APP_CALLBACK_URL must be an absolute HTTP(S) URL without embedded credentials.")
        return value

    @field_validator("cors_origins")
    @classmethod
    def validate_cors_origins(cls, value: str) -> str:
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if not origins or "*" in origins:
            raise ValueError("CORS_ORIGINS must list explicit origins; wildcard origins are not allowed.")
        for origin in origins:
            parsed = urlsplit(origin)
            if (
                parsed.scheme not in {"http", "https"}
                or not parsed.hostname
                or parsed.username
                or parsed.password
                or parsed.path not in {"", "/"}
                or parsed.query
                or parsed.fragment
            ):
                raise ValueError("CORS_ORIGINS entries must be origins without paths, queries, or fragments.")
        return ",".join(origins)

    @field_validator("github_app_client_id", "github_app_callback_url", mode="before")
    @classmethod
    def discard_optional_templates(cls, value):
        if not isinstance(value, str) or not value.strip() or value.strip().lower().startswith("your-"):
            return None
        return value.strip()

    @field_validator("github_app_client_secret", "gemini_api_key", mode="before")
    @classmethod
    def discard_optional_secret_templates(cls, value):
        raw = value.get_secret_value() if isinstance(value, SecretStr) else value
        if isinstance(raw, str) and (not raw.strip() or raw.strip().lower().startswith("your-")):
            return None
        return raw

    @field_validator("github_token_encryption_key", mode="before")
    @classmethod
    def validate_optional_fernet_key(cls, value):
        raw = value.get_secret_value() if isinstance(value, SecretStr) else value
        if isinstance(raw, str) and raw.strip():
            try:
                Fernet(raw.strip().encode())
            except (ValueError, TypeError):
                return None
            return raw.strip()
        return None

    @field_validator("github_webhook_secret", mode="before")
    @classmethod
    def discard_optional_webhook_secret_templates(cls, value):
        raw = value.get_secret_value() if isinstance(value, SecretStr) else value
        if not isinstance(raw, str) or not raw.strip() or raw.strip().lower().startswith("your-"):
            return None
        return raw.strip()

    @model_validator(mode="after")
    def validate_required_database(self):
        parsed = urlsplit(self.database_url)
        placeholder_database = (
            parsed.hostname and parsed.hostname.lower() == "host"
        ) or (parsed.username and parsed.username.upper() == "USER") or (
            parsed.password and parsed.password.upper() == "PASSWORD"
        ) or parsed.path.strip("/").upper() == "DATABASE_NAME"
        if self.app_env != "test" and (parsed.scheme != "postgresql+psycopg" or not parsed.hostname or placeholder_database):
            raise ValueError("DATABASE_URL must be a real PostgreSQL URL using the psycopg driver.")
        if self.app_env == "production":
            database_sslmode = parse_qs(parsed.query).get("sslmode", [""])[0].lower()
            if database_sslmode not in {"require", "verify-ca", "verify-full"}:
                raise ValueError("DATABASE_URL must require TLS with sslmode=require, verify-ca, or verify-full in production.")
            if not self.supabase_url:
                raise ValueError("SUPABASE_URL is required in production for authentication.")
            if urlsplit(self.supabase_url).scheme != "https":
                raise ValueError("SUPABASE_URL must use HTTPS in production.")
            if any(urlsplit(origin).scheme != "https" for origin in self.allowed_origins):
                raise ValueError("CORS_ORIGINS must use HTTPS in production.")
            if urlsplit(self.frontend_app_url).scheme != "https":
                raise ValueError("FRONTEND_APP_URL must use HTTPS in production.")
            if urlsplit(self.frontend_app_url).hostname in {"localhost", "127.0.0.1"}:
                raise ValueError("FRONTEND_APP_URL must be set to the deployed frontend origin in production.")
            if self.github_app_callback_url and urlsplit(self.github_app_callback_url).scheme != "https":
                raise ValueError("GITHUB_APP_CALLBACK_URL must use HTTPS in production.")
            if self.github_webhook_secret and len(self.github_webhook_secret.get_secret_value()) < 32:
                raise ValueError("GITHUB_WEBHOOK_SECRET must contain at least 32 characters in production.")
        return self

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def github_configured(self) -> bool:
        return bool(
            self.github_app_client_id
            and self.github_app_client_secret
            and self.github_app_callback_url
            and self.github_token_encryption_key
        )

    @property
    def gemini_configured(self) -> bool:
        return self.gemini_api_key is not None

    @property
    def github_webhook_configured(self) -> bool:
        return self.github_webhook_secret is not None


@lru_cache
def get_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as exc:
        names = {
            "database_url": "DATABASE_URL",
            "supabase_url": "SUPABASE_URL",
            "cors_origins": "CORS_ORIGINS",
            "frontend_app_url": "FRONTEND_APP_URL",
            "github_app_callback_url": "GITHUB_APP_CALLBACK_URL",
            "github_webhook_secret": "GITHUB_WEBHOOK_SECRET",
        }
        config_names = set(names.values())
        invalid = set()
        for error in exc.errors():
            location = error["loc"]
            if location:
                invalid.add(names.get(str(location[0]), "APP_ENV"))
            invalid.update(name for name in config_names if name in str(error["msg"]))
        missing = sorted(invalid or {"APP_ENV"})
        raise RuntimeError(
            "Required configuration is missing or invalid: "
            + ", ".join(missing)
            + ". Copy backend/.env.example to backend/.env and set the listed values."
        ) from exc
