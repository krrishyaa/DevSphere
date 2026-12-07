from functools import lru_cache
from urllib.parse import urlsplit

from cryptography.fernet import Fernet
from pydantic import Field, SecretStr, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    app_name: str = "DevSphere API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = Field(min_length=1)
    supabase_url: str | None = None
    cors_origins: str = "http://localhost:5173"
    log_level: str = "INFO"
    github_app_id: str | None = None
    github_app_private_key_path: str | None = None
    github_app_client_id: str | None = None
    github_app_client_secret: SecretStr | None = None
    github_app_callback_url: str | None = None
    github_token_encryption_key: SecretStr | None = None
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
        if parsed.scheme not in {"https", "http"} or not parsed.hostname:
            return None
        return value.strip()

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


@lru_cache
def get_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as exc:
        missing = ["DATABASE_URL"]
        raise RuntimeError(
            "Required configuration is missing or invalid: "
            + ", ".join(missing)
            + ". Copy backend/.env.example to backend/.env and set DATABASE_URL to your PostgreSQL connection string."
        ) from exc
