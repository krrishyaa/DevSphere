import secrets
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.core.config import Settings
from app.integrations.github import GitHubClient, GitHubError
from app.models.integration import GitHubOAuthState, Integration, Repository
from app.models.profile import utc_now
from app.models.project import Project
from app.repositories.integrations import (
    add_integration,
    add_oauth_state,
    add_project_repository_link,
    get_oauth_state,
    get_owned_repository,
    get_user_integration,
    list_owned_repositories,
    unlink_project_repository,
    upsert_repositories,
)
from app.repositories.integrations import (
    list_project_repositories as list_project_repository_records,
)
from app.repositories.profiles import ensure_profile
from app.schemas.integrations import RepositoryPage
from app.services.credentials import (
    CredentialDecryptionError,
    decrypt_credential,
    encrypt_credential,
)
from app.services.notifications import create_user_notification


def list_integrations(session: Session, user: UserIdentity, settings: Settings) -> list[dict]:
    ensure_profile(session, user)
    github = get_user_integration(session, user.id, "github")
    session.commit()
    connected = bool(settings.github_configured and github and github.status == "connected")
    github_message = None
    if not settings.github_configured:
        github_message = _github_setup_message(settings)
    elif not connected:
        github_message = "Connect your GitHub account to browse repositories."
    return [
        {
            "provider": "github",
            "status": "unconfigured" if not settings.github_configured else github.status if github else "disconnected",
            "configured": settings.github_configured,
            "connected": connected,
            "github_login": github.github_login if github else None,
            "last_synced_at": github.last_synced_at if github else None,
            "sync_status": github.sync_status if github else "idle",
            "sync_error": github.sync_error if github else None,
            "message": github_message,
            "webhook_configured": settings.github_webhook_configured,
        },
        {
            "provider": "gemini",
            "status": "configured" if settings.gemini_configured else "unconfigured",
            "configured": settings.gemini_configured,
            "connected": settings.gemini_configured,
            "message": None if settings.gemini_configured else "Set GEMINI_API_KEY in backend/.env to enable the AI assistant.",
        },
    ]


def start_github_connection(
    session: Session,
    user: UserIdentity,
    settings: Settings,
    client: GitHubClient,
) -> str:
    if not settings.github_configured:
        raise HTTPException(status_code=503, detail=_github_setup_message(settings))
    ensure_profile(session, user)
    raw_state = secrets.token_urlsafe(32)
    state = GitHubOAuthState(
        user_id=user.id,
        state_hash=sha256(raw_state.encode()).hexdigest(),
        expires_at=utc_now() + timedelta(minutes=10),
    )
    add_oauth_state(session, state)
    session.commit()
    try:
        return client.authorization_url(raw_state)
    except GitHubError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def complete_github_connection(
    session: Session,
    *,
    code: str,
    raw_state: str,
    settings: Settings,
    client: GitHubClient,
) -> str:
    if not settings.github_configured:
        return github_frontend_result(settings, "error", "github_not_configured")
    if len(code) > 512 or len(raw_state) > 256:
        return github_frontend_result(settings, "error", "invalid_callback")
    state = get_oauth_state(session, sha256(raw_state.encode()).hexdigest())
    now = utc_now()
    if not state or state.consumed_at or _as_utc(state.expires_at) <= now:
        session.rollback()
        return github_frontend_result(settings, "error", "invalid_or_expired_state")
    state.consumed_at = now
    user_id = state.user_id
    session.commit()  # Consume before the network request so a callback cannot be replayed.
    try:
        tokens = client.exchange_code(code)
        github_user = client.get_user(tokens.access_token)
        integration = get_user_integration(session, user_id, "github")
        if integration is None:
            integration = Integration(user_id=user_id, provider="github", status="connected")
            add_integration(session, integration)
        _save_tokens(integration, tokens, settings)
        integration.github_login = github_user.login
        integration.github_user_id = github_user.provider_user_id
        integration.status = "connected"
        integration.sync_status = "idle"
        integration.sync_error = None
        session.commit()
        return github_frontend_result(settings, "connected")
    except (GitHubError, CredentialDecryptionError):
        session.rollback()
        return github_frontend_result(settings, "error", "authorization_failed")


def sync_github_repositories(session: Session, user: UserIdentity, settings: Settings, client: GitHubClient) -> dict:
    integration = _connected_integration(session, user.id, settings)
    integration.sync_status = "syncing"
    integration.sync_error = None
    session.commit()
    try:
        access_token = _access_token(session, integration, settings, client)
        page = client.list_repositories(access_token, integration.repositories_etag)
        if page.not_modified:
            changed = 0
        else:
            changed = upsert_repositories(session, integration, page.items, complete=page.complete)
        integration.repositories_etag = page.etag
        integration.last_synced_at = utc_now()
        integration.sync_status = "success"
        integration.sync_error = None
        repository_count = len(page.items) if not page.not_modified else int(
            session.scalar(select(func.count()).select_from(Repository).where(Repository.user_id == user.id)) or 0
        )
        create_user_notification(
            session,
            user_id=user.id,
            dedupe_key=f"github-sync:{integration.id}:{integration.last_synced_at.strftime('%Y%m%d%H%M')}",
            notification_type="github_sync_completed",
            title="GitHub repository sync completed",
            message=f"DevSphere synchronized {repository_count} repositories from GitHub.",
            entity_type="integration",
            entity_id=integration.id,
        )
        session.commit()
        return {
            "synchronized": repository_count,
            "changed": changed,
            "complete": page.complete,
            "last_synced_at": integration.last_synced_at,
            "status": integration.sync_status,
        }
    except (GitHubError, CredentialDecryptionError) as exc:
        session.rollback()
        integration = get_user_integration(session, user.id, "github")
        if integration:
            integration.sync_status = "error"
            integration.sync_error = str(exc)[:500]
            create_user_notification(
                session,
                user_id=user.id,
                dedupe_key=f"github-sync-error:{integration.id}:{utc_now().strftime('%Y%m%d%H')}",
                notification_type="github_integration_error",
                title="GitHub synchronization failed",
                message="GitHub could not be synchronized. Check the integration status and reconnect if authorization expired.",
                entity_type="integration",
                entity_id=integration.id,
            )
            session.commit()
        if isinstance(exc, GitHubError) and exc.status_code == 401:
            raise HTTPException(status_code=503, detail="GitHub authorization expired. Reconnect GitHub.") from exc
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def list_github_repositories(
    session: Session,
    user: UserIdentity,
    settings: Settings,
    *,
    q: str | None,
    visibility: str | None,
    limit: int,
    offset: int,
) -> RepositoryPage:
    integration = _connected_integration(session, user.id, settings)
    items = list_owned_repositories(session, user.id, q=q, visibility=visibility, limit=limit, offset=offset)
    total = session.scalar(select(func.count()).select_from(Repository).where(Repository.user_id == user.id)) or 0
    return RepositoryPage(
        items=items,
        limit=limit,
        offset=offset,
        sync_status=integration.sync_status,
        last_synced_at=integration.last_synced_at,
        total=total,
    )


def get_github_repository_details(
    session: Session,
    user: UserIdentity,
    repository_id: UUID,
    settings: Settings,
    client: GitHubClient,
) -> dict:
    integration = _connected_integration(session, user.id, settings)
    repository = get_owned_repository(session, user.id, repository_id)
    if not repository or repository.integration_id != integration.id:
        raise HTTPException(status_code=404, detail="Repository not found.")
    now = utc_now()
    if repository.details_cache and repository.details_cached_at and _as_utc(repository.details_cached_at) > now - timedelta(seconds=60):
        return {"repository": repository, **repository.details_cache, "cached": True}
    access_token = _access_token(session, integration, settings, client)
    try:
        details = client.repository_details(access_token, repository.full_name)
    except GitHubError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    data = {
        "branches": details.branches,
        "commits": details.commits,
        "open_pull_requests": details.open_pull_requests,
        "closed_pull_requests": details.closed_pull_requests,
        "open_issues": details.open_issues,
        "closed_issues": details.closed_issues,
    }
    repository.details_cache = data
    repository.details_cached_at = now
    session.commit()
    return {"repository": repository, **data, "cached": False}


def list_project_repositories(session: Session, user: UserIdentity, project_id: UUID) -> list:
    project = session.scalar(select(Project).where(Project.id == project_id, Project.user_id == user.id))
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    return list_project_repository_records(session, user.id, project_id)


def link_repository_to_project(session: Session, user: UserIdentity, project_id: UUID, repository_id: UUID) -> list:
    project = session.scalar(select(Project).where(Project.id == project_id, Project.user_id == user.id))
    repository = get_owned_repository(session, user.id, repository_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if not repository:
        raise HTTPException(status_code=404, detail="Repository not found.")
    existing = list_project_repository_records(session, user.id, project_id)
    if all(item.id != repository.id for item in existing):
        add_project_repository_link(session, user.id, project_id, repository_id)
        session.commit()
    return list_project_repository_records(session, user.id, project_id)


def unlink_repository_from_project(session: Session, user: UserIdentity, project_id: UUID, repository_id: UUID) -> None:
    project = session.scalar(select(Project).where(Project.id == project_id, Project.user_id == user.id))
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if not get_owned_repository(session, user.id, repository_id):
        raise HTTPException(status_code=404, detail="Repository not found.")
    unlink_project_repository(session, user.id, project_id, repository_id)
    session.commit()


def _connected_integration(session: Session, user_id: UUID, settings: Settings) -> Integration:
    if not settings.github_configured:
        raise HTTPException(status_code=503, detail=_github_setup_message(settings))
    integration = get_user_integration(session, user_id, "github")
    if not integration or integration.status != "connected":
        raise HTTPException(status_code=503, detail="GitHub is disconnected. Connect GitHub before using repository features.")
    return integration


def _github_setup_message(settings: Settings) -> str:
    missing = []
    if not settings.github_app_client_id:
        missing.append("GITHUB_APP_CLIENT_ID")
    if not settings.github_app_client_secret:
        missing.append("GITHUB_APP_CLIENT_SECRET")
    if not settings.github_app_callback_url:
        missing.append("GITHUB_APP_CALLBACK_URL")
    if not settings.github_token_encryption_key:
        missing.append("GITHUB_TOKEN_ENCRYPTION_KEY")
    return "GitHub is disabled. Set " + ", ".join(missing) + " in backend/.env to enable it."


def _access_token(session: Session, integration: Integration, settings: Settings, client: GitHubClient) -> str:
    now = utc_now()
    expiry = _as_utc(integration.access_token_expires_at) if integration.access_token_expires_at else None
    if expiry and expiry <= now + timedelta(seconds=60):
        refresh_expiry = _as_utc(integration.refresh_token_expires_at) if integration.refresh_token_expires_at else None
        if not integration.refresh_token_ciphertext or (refresh_expiry and refresh_expiry <= now):
            integration.status = "error"
            session.commit()
            raise CredentialDecryptionError("GitHub authorization expired. Reconnect GitHub.")
        refresh = decrypt_credential(settings, integration.refresh_token_ciphertext)
        tokens = client.refresh_token(refresh)
        _save_tokens(integration, tokens, settings)
        integration.status = "connected"
        session.commit()
    return decrypt_credential(settings, integration.access_token_ciphertext)


def _save_tokens(integration: Integration, tokens, settings: Settings) -> None:
    integration.access_token_ciphertext = encrypt_credential(settings, tokens.access_token)
    integration.refresh_token_ciphertext = encrypt_credential(settings, tokens.refresh_token) if tokens.refresh_token else None
    now = utc_now()
    integration.access_token_expires_at = now + timedelta(seconds=tokens.expires_in) if tokens.expires_in else None
    integration.refresh_token_expires_at = now + timedelta(seconds=tokens.refresh_token_expires_in) if tokens.refresh_token_expires_in else None


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def github_frontend_result(settings: Settings, status: str, reason: str | None = None) -> str:
    from urllib.parse import urlencode

    query = {"github": status}
    if reason:
        query["reason"] = reason
    return f"{settings.frontend_app_url.rstrip('/')}/integrations?{urlencode(query)}"
