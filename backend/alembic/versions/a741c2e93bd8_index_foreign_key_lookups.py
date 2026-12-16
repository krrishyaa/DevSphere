"""index foreign-key lookup columns flagged by the database advisor

Revision ID: a741c2e93bd8
Revises: d81385bb5421
Create Date: 2026-12-09
"""
from collections.abc import Sequence

from alembic import op

revision: str = "a741c2e93bd8"
down_revision: str | None = "d81385bb5421"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "ix_assistant_conversations_project_id",
        "assistant_conversations",
        ["project_id"],
    )
    op.create_index(
        "ix_assistant_messages_owner_conversation",
        "assistant_messages",
        ["user_id", "conversation_id"],
    )
    op.create_index(
        "ix_repositories_owner_integration",
        "repositories",
        ["user_id", "integration_id"],
    )
    op.create_index(
        "ix_tasks_owner_project",
        "tasks",
        ["user_id", "project_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_tasks_owner_project", table_name="tasks")
    op.drop_index("ix_repositories_owner_integration", table_name="repositories")
    op.drop_index("ix_assistant_messages_owner_conversation", table_name="assistant_messages")
    op.drop_index("ix_assistant_conversations_project_id", table_name="assistant_conversations")
