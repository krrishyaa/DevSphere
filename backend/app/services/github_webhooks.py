from __future__ import annotations

import hashlib
import hmac
import json
import re
from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.integration import GitHubWebhookDelivery, Integration, ProjectRepository, Repository
from app.schemas.github_webhook import GitHubWebhookPayload
from app.services.activity import record_activity
from app.services.notifications import create_user_notification

_MAX_WEBHOOK_BYTES = 1_000_000
_SUPPORTED_EVENTS = {"ping", "push", "issues", "pull_request", "repository", "installation"}
_SAFE_ACTION = re.compile(r"^[a-z_]{1,40}$")
_SAFE_DELIVERY = re.compile(r"^[A-Za-z0-9-]{1,100}$")


def process_github_webhook(
    session: Session,
    settings: Settings,
    *,
    raw_body: bytes,
    signature: str | None,
    delivery_id: str | None,
    event_type: str | None,
) -> dict:
    if not settings.github_webhook_secret:
        raise HTTPException(status_code=503, detail="GitHub webhooks are disabled. Set GITHUB_WEBHOOK_SECRET in backend/.env.")
    if len(raw_body) > _MAX_WEBHOOK_BYTES:
        raise HTTPException(status_code=413, detail="GitHub webhook payload exceeds the 1 MB limit.")
    if not signature or len(signature) != 71 or not signature.startswith("sha256="):
        raise HTTPException(status_code=401, detail="GitHub webhook signature is invalid.")
    expected = "sha256=" + hmac.new(
        settings.github_webhook_secret.get_secret_value().encode(), raw_body, hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(signature, expected):
        raise HTTPException(status_code=401, detail="GitHub webhook signature is invalid.")
    if not delivery_id or not _SAFE_DELIVERY.fullmatch(delivery_id):
        raise HTTPException(status_code=400, detail="GitHub webhook delivery identifier is invalid.")
    if not event_type or len(event_type) > 40:
        raise HTTPException(status_code=400, detail="GitHub webhook event type is invalid.")
    try:
        raw_payload = json.loads(raw_body)
        payload = GitHubWebhookPayload.model_validate(raw_payload)
    except (json.JSONDecodeError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail="GitHub webhook payload is invalid.") from exc
    if not isinstance(raw_payload, dict):
        raise HTTPException(status_code=400, detail="GitHub webhook payload must be a JSON object.")

    event = event_type.lower()
    action = payload.action if payload.action and _SAFE_ACTION.fullmatch(payload.action) else None
    provider_repository_id = str(payload.repository.id) if payload.repository else None
    payload_hash = hashlib.sha256(raw_body).hexdigest()
    if not _insert_delivery(session, {
        "delivery_id": delivery_id,
        "payload_sha256": payload_hash,
        "event_type": event,
        "action": action,
        "repository_provider_id": provider_repository_id,
        "received_at": datetime.now(UTC),
    }):
        session.commit()
        return {"received": True, "duplicate": True, "event_type": event, "projects_updated": 0}

    projects_updated = 0
    if event not in _SUPPORTED_EVENTS:
        session.commit()
        return {"received": True, "duplicate": False, "ignored": True, "event_type": event, "projects_updated": 0}
    if event == "installation":
        _handle_installation_event(session, payload, action, delivery_id)
    elif event in {"push", "issues", "pull_request", "repository"} and payload.repository:
        projects_updated = _record_repository_activity(
            session,
            provider_repository_id=provider_repository_id,
            event_type=event,
            action=action,
            branch=_safe_branch(payload.ref) if event == "push" else None,
            commit_count=len(payload.commits) if event == "push" else None,
            updated_at=payload.repository.updated_at,
            pushed_at=payload.repository.pushed_at,
        )
    session.commit()
    return {"received": True, "duplicate": False, "ignored": False, "event_type": event, "projects_updated": projects_updated}


def _insert_delivery(session: Session, values: dict) -> bool:
    dialect = session.get_bind().dialect.name
    if dialect == "postgresql":
        statement = pg_insert(GitHubWebhookDelivery).values(**values).on_conflict_do_nothing()
        return bool(session.execute(statement).rowcount)
    if dialect == "sqlite":
        statement = sqlite_insert(GitHubWebhookDelivery).values(**values).on_conflict_do_nothing()
        return bool(session.execute(statement).rowcount)
    existing = session.scalar(select(GitHubWebhookDelivery.delivery_id).where(
        (GitHubWebhookDelivery.delivery_id == values["delivery_id"])
        | (GitHubWebhookDelivery.payload_sha256 == values["payload_sha256"])
    ))
    if existing:
        return False
    session.add(GitHubWebhookDelivery(**values))
    session.flush()
    return True


def _record_repository_activity(
    session: Session,
    *,
    provider_repository_id: str | None,
    event_type: str,
    action: str | None,
    branch: str | None,
    commit_count: int | None,
    updated_at: datetime | None,
    pushed_at: datetime | None,
) -> int:
    if provider_repository_id is None:
        return 0
    repositories = list(session.scalars(
        select(Repository).join(Integration, Repository.integration_id == Integration.id).where(
            Repository.provider_repository_id == provider_repository_id,
            Repository.user_id == Integration.user_id,
            Integration.provider == "github",
            Integration.status == "connected",
        )
    ))
    linked_projects: set[tuple[str, str]] = set()
    activity_name = f"github_{event_type}" + (f"_{action}" if action else "")
    for repository in repositories:
        repository.details_cache = None
        repository.details_cached_at = None
        if updated_at and (repository.provider_updated_at is None or updated_at > repository.provider_updated_at):
            repository.provider_updated_at = updated_at
        if pushed_at and (repository.pushed_at is None or pushed_at > repository.pushed_at):
            repository.pushed_at = pushed_at
        links = session.execute(
            select(ProjectRepository.user_id, ProjectRepository.project_id).where(
                ProjectRepository.user_id == repository.user_id,
                ProjectRepository.repository_id == repository.id,
            )
        ).all()
        for user_id, project_id in links:
            link = (str(user_id), str(project_id))
            if link in linked_projects:
                continue
            linked_projects.add(link)
            metadata = {"repository": repository.full_name, "event": event_type}
            if action:
                metadata["action"] = action
            if branch:
                metadata["branch"] = branch
            if commit_count is not None:
                metadata["commit_count"] = commit_count
            record_activity(
                session,
                user_id=user_id,
                event_type=activity_name[:40],
                entity_type="project",
                entity_id=project_id,
                metadata=metadata,
            )
    return len(linked_projects)


def _handle_installation_event(session: Session, payload: GitHubWebhookPayload, action: str | None, delivery_id: str) -> None:
    account = payload.installation.account if payload.installation else None
    if not account or action not in {"deleted", "suspend", "unsuspend"}:
        return
    provider_user_id = str(account.id)
    integrations = list(session.scalars(select(Integration).where(
        Integration.provider == "github", Integration.github_user_id == provider_user_id
    )))
    for integration in integrations:
        if action == "deleted":
            integration.status = "disconnected"
            integration.access_token_ciphertext = None
            integration.refresh_token_ciphertext = None
            integration.access_token_expires_at = None
            integration.refresh_token_expires_at = None
            integration.sync_error = "GitHub App installation was removed. Reconnect to continue."
        elif action == "suspend":
            integration.status = "error"
            integration.sync_error = "GitHub App installation was suspended. Reconnect after access is restored."
        else:
            integration.status = "error"
            integration.sync_error = "GitHub App installation was unsuspended. Reconnect to verify access."
        integration.sync_status = "error"
        create_user_notification(
            session,
            user_id=integration.user_id,
            dedupe_key=f"github-installation:{integration.id}:{delivery_id}",
            notification_type="github_integration_error",
            title="GitHub App access changed",
            message=integration.sync_error,
            entity_type="integration",
            entity_id=integration.id,
        )


def _safe_branch(value: str | None) -> str | None:
    if not value or not value.startswith("refs/heads/"):
        return None
    branch = value.removeprefix("refs/heads/")[:255]
    if any(ord(character) < 32 for character in branch):
        return None
    return branch or None
