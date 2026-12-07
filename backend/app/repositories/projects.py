from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.project import Project


def list_owned_projects(
    session: Session,
    user_id: UUID,
    *,
    q: str | None,
    status_filter: str | None,
    sort: str,
) -> list[Project]:
    statement = select(Project).where(Project.user_id == user_id)
    if q:
        statement = statement.where(Project.name.ilike(f"%{q}%"))
    if status_filter:
        statement = statement.where(Project.status == status_filter)
    order = {
        "updated": Project.updated_at.desc(),
        "name": Project.name.asc(),
        "start_date": Project.start_date.asc(),
    }[sort]
    return list(session.scalars(statement.order_by(order, Project.id).limit(200)))


def get_owned_project(session: Session, user_id: UUID, project_id: UUID) -> Project | None:
    return session.scalar(select(Project).where(Project.id == project_id, Project.user_id == user_id))


def add_project(session: Session, project: Project) -> None:
    session.add(project)
    session.flush()


def delete_project(session: Session, project: Project) -> None:
    session.delete(project)
