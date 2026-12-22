import os
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.models.profile import Profile
from app.models.project import Project
from app.models.task import Task
from app.repositories.dashboard import get_dashboard_data


@pytest.mark.skipif(not os.getenv("TEST_POSTGRES_URL"), reason="Set TEST_POSTGRES_URL to run against PostgreSQL")
def test_postgres_dashboard_in_rollback_transaction():
    engine = create_engine(os.environ["TEST_POSTGRES_URL"])
    try:
        assert engine.dialect.name == "postgresql"
        with engine.connect() as connection:
            transaction = connection.begin()
            try:
                assert connection.scalar(text("SELECT version_num FROM alembic_version"))
                with Session(bind=connection) as session:
                    owner_id = uuid4()
                    session.add(Profile(id=owner_id, display_name="Integration test"))
                    session.flush()
                    project = Project(user_id=owner_id, name="Integration test", status="active")
                    session.add(project)
                    session.flush()
                    session.add_all([
                        Task(user_id=owner_id, project_id=project.id, title="Due", priority="high",
                             due_date=datetime.now(UTC).date() - timedelta(days=1)),
                        Task(user_id=owner_id, project_id=project.id, title="Done", status="done"),
                    ])
                    session.flush()
                    data = get_dashboard_data(session, owner_id)
                    assert data["total_projects"] == 1
                    assert data["project_progress"][0]["completed_tasks"] == 1
                    assert data["project_progress"][0]["total_tasks"] == 2
                    assert [task.title for task in data["focus_tasks"]] == ["Due"]
            finally:
                transaction.rollback()
    finally:
        engine.dispose()
