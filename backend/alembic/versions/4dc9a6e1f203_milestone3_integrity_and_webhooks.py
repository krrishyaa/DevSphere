"""strengthen ownership relations and add signed GitHub delivery records

Revision ID: 4dc9a6e1f203
Revises: c27a91f36e02
Create Date: 2026-12-08
"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "4dc9a6e1f203"
down_revision: str | None = "c27a91f36e02"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("repositories") as batch:
        batch.create_foreign_key(
            "fk_repositories_owner_integration",
            "integrations",
            ["user_id", "integration_id"],
            ["user_id", "id"],
            ondelete="CASCADE",
        )

    with op.batch_alter_table("project_repositories") as batch:
        batch.create_foreign_key(
            "fk_project_repositories_owner_project",
            "projects",
            ["user_id", "project_id"],
            ["user_id", "id"],
            ondelete="CASCADE",
        )
        batch.create_foreign_key(
            "fk_project_repositories_owner_repository",
            "repositories",
            ["user_id", "repository_id"],
            ["user_id", "id"],
            ondelete="CASCADE",
        )

    with op.batch_alter_table("assistant_conversations") as batch:
        batch.create_unique_constraint("uq_assistant_conversations_user_id_id", ["user_id", "id"])

    with op.batch_alter_table("assistant_messages") as batch:
        batch.create_foreign_key(
            "fk_assistant_messages_owner_conversation",
            "assistant_conversations",
            ["user_id", "conversation_id"],
            ["user_id", "id"],
            ondelete="CASCADE",
        )

    op.create_table(
        "github_webhook_deliveries",
        sa.Column("delivery_id", sa.String(length=100), nullable=False),
        sa.Column("payload_sha256", sa.String(length=64), nullable=False),
        sa.Column("event_type", sa.String(length=40), nullable=False),
        sa.Column("action", sa.String(length=40), nullable=True),
        sa.Column("repository_provider_id", sa.String(length=128), nullable=True),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("delivery_id"),
        sa.UniqueConstraint("payload_sha256", name="uq_github_webhook_payload_sha256"),
    )
    op.create_index(
        "ix_github_webhook_deliveries_repository_provider_id",
        "github_webhook_deliveries",
        ["repository_provider_id"],
    )
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE github_webhook_deliveries ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE github_webhook_deliveries DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_github_webhook_deliveries_repository_provider_id", table_name="github_webhook_deliveries")
    op.drop_table("github_webhook_deliveries")

    with op.batch_alter_table("assistant_messages") as batch:
        batch.drop_constraint("fk_assistant_messages_owner_conversation", type_="foreignkey")
    with op.batch_alter_table("assistant_conversations") as batch:
        batch.drop_constraint("uq_assistant_conversations_user_id_id", type_="unique")
    with op.batch_alter_table("project_repositories") as batch:
        batch.drop_constraint("fk_project_repositories_owner_repository", type_="foreignkey")
        batch.drop_constraint("fk_project_repositories_owner_project", type_="foreignkey")
    with op.batch_alter_table("repositories") as batch:
        batch.drop_constraint("fk_repositories_owner_integration", type_="foreignkey")
