from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.integration import GitHubOAuthState, Integration, ProjectRepository, Repository
from app.models.profile import utc_now


def get_user_integration(session: Session, user_id: UUID, provider: str) -> Integration | None:
    return session.scalar(select(Integration).where(Integration.user_id == user_id, Integration.provider == provider))


def add_integration(session: Session, integration: Integration) -> None:
    session.add(integration)
    session.flush()


def add_oauth_state(session: Session, state: GitHubOAuthState) -> None:
    session.add(state)
    session.flush()


def get_oauth_state(session: Session, state_hash: str) -> GitHubOAuthState | None:
    return session.scalar(select(GitHubOAuthState).where(GitHubOAuthState.state_hash == state_hash))


def get_owned_repository(session: Session, user_id: UUID, repository_id: UUID) -> Repository | None:
    return session.scalar(select(Repository).where(Repository.user_id == user_id, Repository.id == repository_id))


def get_repository_by_provider_id(session: Session, integration_id: UUID, provider_repository_id: str) -> Repository | None:
    return session.scalar(select(Repository).where(
        Repository.integration_id == integration_id,
        Repository.provider_repository_id == provider_repository_id,
    ))


def list_owned_repositories(
    session: Session,
    user_id: UUID,
    *,
    q: str | None,
    visibility: str | None,
    limit: int,
    offset: int,
) -> list[Repository]:
    statement = select(Repository).where(Repository.user_id == user_id)
    if q:
        statement = statement.where(Repository.full_name.ilike(f"%{q}%"))
    if visibility:
        statement = statement.where(Repository.visibility == visibility)
    return list(session.scalars(statement.order_by(Repository.provider_updated_at.desc().nullslast(), Repository.full_name).offset(offset).limit(limit)))


def upsert_repositories(session: Session, integration: Integration, items: list, *, complete: bool) -> int:
    seen: set[str] = set()
    changed = 0
    for item in items:
        seen.add(item.provider_repository_id)
        record = get_repository_by_provider_id(session, integration.id, item.provider_repository_id)
        if record is None:
            record = Repository(
                user_id=integration.user_id,
                integration_id=integration.id,
                provider_repository_id=item.provider_repository_id,
                name=item.name,
                full_name=item.full_name,
                url=item.url,
                visibility=item.visibility,
            )
            session.add(record)
        record.name = item.name
        record.full_name = item.full_name
        record.url = item.url
        record.default_branch = item.default_branch
        record.visibility = item.visibility
        record.description = item.description
        record.primary_language = item.primary_language
        record.provider_updated_at = item.provider_updated_at
        record.pushed_at = item.pushed_at
        record.synced_at = utc_now()
        changed += 1
    session.flush()
    if complete:
        stale = session.scalars(select(Repository).where(
            Repository.integration_id == integration.id,
            Repository.provider_repository_id.not_in(seen) if seen else True,
        )).all()
        for record in stale:
            session.delete(record)
    return changed


def add_project_repository_link(session: Session, user_id: UUID, project_id: UUID, repository_id: UUID) -> ProjectRepository:
    link = ProjectRepository(user_id=user_id, project_id=project_id, repository_id=repository_id)
    session.add(link)
    session.flush()
    return link


def list_project_repositories(session: Session, user_id: UUID, project_id: UUID) -> list[Repository]:
    statement = select(Repository).join(
        ProjectRepository,
        ProjectRepository.repository_id == Repository.id,
    ).where(
        ProjectRepository.user_id == user_id,
        ProjectRepository.project_id == project_id,
        Repository.user_id == user_id,
    )
    return list(session.scalars(statement.order_by(Repository.full_name)))


def unlink_project_repository(session: Session, user_id: UUID, project_id: UUID, repository_id: UUID) -> bool:
    result = session.execute(delete(ProjectRepository).where(
        ProjectRepository.user_id == user_id,
        ProjectRepository.project_id == project_id,
        ProjectRepository.repository_id == repository_id,
    ))
    return bool(result.rowcount)
