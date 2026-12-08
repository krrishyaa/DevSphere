from collections.abc import Generator
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.integrations.github import GitHubClient, create_github_client
from app.schemas.integrations import (
    GitHubConnectResponse,
    GitHubSyncResult,
    IntegrationStatus,
    ProjectRepositoryLink,
    RepositoryDetails,
    RepositoryPage,
    RepositoryRead,
)
from app.services.github_webhooks import process_github_webhook
from app.services.integrations import (
    complete_github_connection,
    get_github_repository_details,
    github_frontend_result,
    link_repository_to_project,
    list_github_repositories,
    list_integrations,
    list_project_repositories,
    start_github_connection,
    sync_github_repositories,
    unlink_repository_from_project,
)

router = APIRouter(prefix="/integrations", tags=["integrations"])
MAX_WEBHOOK_BYTES = 1_000_000


def get_github_client(settings: Settings = Depends(get_settings)) -> Generator[GitHubClient, None, None]:
    client = create_github_client(settings)
    try:
        yield client
    finally:
        client.close()


@router.get("", response_model=list[IntegrationStatus])
def get_integrations(
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    return list_integrations(session, user, settings)


@router.post("/github/connect", response_model=GitHubConnectResponse)
def connect_github(
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    client: GitHubClient = Depends(get_github_client),
):
    return {"authorization_url": start_github_connection(session, user, settings, client)}


@router.get("/github/callback", response_class=RedirectResponse, include_in_schema=False)
def github_callback(
    code: str | None = Query(default=None, max_length=512),
    state: str | None = Query(default=None, max_length=256),
    error: str | None = Query(default=None, max_length=100),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    client: GitHubClient = Depends(get_github_client),
):
    if error or not code or not state:
        query_reason = "authorization_declined" if error == "access_denied" else "invalid_callback"
        return RedirectResponse(github_frontend_result(settings, "error", query_reason), status_code=303)
    location = complete_github_connection(session, code=code, raw_state=state, settings=settings, client=client)
    return RedirectResponse(location, status_code=303)


@router.post("/github/webhook", status_code=202)
async def receive_github_webhook(
    request: Request,
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if not settings.github_webhook_secret:
        raise HTTPException(status_code=503, detail="GitHub webhooks are disabled. Set GITHUB_WEBHOOK_SECRET in backend/.env.")
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_WEBHOOK_BYTES:
                raise HTTPException(status_code=413, detail="GitHub webhook payload exceeds the 1 MB limit.")
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Content-Length header is invalid.") from exc
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_WEBHOOK_BYTES:
            raise HTTPException(status_code=413, detail="GitHub webhook payload exceeds the 1 MB limit.")
        body.extend(chunk)
    return process_github_webhook(
        session,
        settings,
        raw_body=bytes(body),
        signature=request.headers.get("x-hub-signature-256"),
        delivery_id=request.headers.get("x-github-delivery"),
        event_type=request.headers.get("x-github-event"),
    )


@router.post("/github/sync", response_model=GitHubSyncResult)
def sync_github(
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    client: GitHubClient = Depends(get_github_client),
):
    return sync_github_repositories(session, user, settings, client)


@router.get("/github/repositories", response_model=RepositoryPage)
def get_github_repositories(
    q: str | None = Query(default=None, max_length=200),
    visibility: Literal["public", "private"] | None = None,
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=100_000),
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    return list_github_repositories(session, user, settings, q=q, visibility=visibility, limit=limit, offset=offset)


@router.get("/github/repositories/{repository_id}", response_model=RepositoryDetails)
def get_github_repository(
    repository_id: UUID,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    client: GitHubClient = Depends(get_github_client),
):
    return get_github_repository_details(session, user, repository_id, settings, client)


@router.get("/projects/{project_id}/repositories", response_model=list[RepositoryRead])
def get_project_repositories(
    project_id: UUID,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return list_project_repositories(session, user, project_id)


@router.post("/projects/{project_id}/repositories", response_model=list[RepositoryRead])
def post_project_repository(
    project_id: UUID,
    payload: ProjectRepositoryLink,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return link_repository_to_project(session, user, project_id, payload.repository_id)


@router.delete("/projects/{project_id}/repositories/{repository_id}", status_code=204)
def delete_project_repository(
    project_id: UUID,
    repository_id: UUID,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    unlink_repository_from_project(session, user, project_id, repository_id)
