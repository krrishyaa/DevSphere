"""milestone 2 feature foundations

Revision ID: c27a91f36e02
Revises: 90501a3b06b5
Create Date: 2026-12-07
"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c27a91f36e02"
down_revision: str | None = "90501a3b06b5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("integrations", sa.Column("access_token_ciphertext", sa.Text(), nullable=True))
    op.add_column("integrations", sa.Column("refresh_token_ciphertext", sa.Text(), nullable=True))
    op.add_column("integrations", sa.Column("access_token_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("integrations", sa.Column("refresh_token_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("integrations", sa.Column("github_login", sa.String(length=100), nullable=True))
    op.add_column("integrations", sa.Column("github_user_id", sa.String(length=100), nullable=True))
    op.add_column("integrations", sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("integrations", sa.Column("sync_status", sa.String(length=20), server_default="idle", nullable=False))
    op.add_column("integrations", sa.Column("sync_error", sa.String(length=500), nullable=True))
    op.add_column("integrations", sa.Column("repositories_etag", sa.String(length=500), nullable=True))

    op.add_column("user_preferences", sa.Column("notifications_enabled", sa.Boolean(), server_default=sa.true(), nullable=False))
    op.add_column("user_preferences", sa.Column("task_due_reminders", sa.Boolean(), server_default=sa.true(), nullable=False))
    op.add_column("user_preferences", sa.Column("project_milestone_reminders", sa.Boolean(), server_default=sa.true(), nullable=False))

    op.add_column("repositories", sa.Column("user_id", sa.Uuid(), nullable=True))
    op.add_column("repositories", sa.Column("description", sa.Text(), nullable=True))
    op.add_column("repositories", sa.Column("primary_language", sa.String(length=100), nullable=True))
    op.add_column("repositories", sa.Column("provider_updated_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("repositories", sa.Column("pushed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("repositories", sa.Column("details_cache", sa.JSON(), nullable=True))
    op.add_column("repositories", sa.Column("details_cached_at", sa.DateTime(timezone=True), nullable=True))
    op.execute(sa.text("UPDATE repositories SET user_id = (SELECT user_id FROM integrations WHERE integrations.id = repositories.integration_id) WHERE user_id IS NULL"))
    with op.batch_alter_table("repositories") as batch:
        batch.alter_column("user_id", existing_type=sa.Uuid(), nullable=False)
        batch.create_foreign_key("fk_repositories_user_id_profiles", "profiles", ["user_id"], ["id"], ondelete="CASCADE")
    op.create_index("ix_repositories_user_id", "repositories", ["user_id"], unique=False)
    op.create_index("ix_repositories_user_id_full_name", "repositories", ["user_id", "full_name"], unique=False)
    op.create_index("ix_repositories_user_id_id", "repositories", ["user_id", "id"], unique=True)

    op.create_index("ix_integrations_user_id_id", "integrations", ["user_id", "id"], unique=True)
    op.create_table(
        "github_oauth_states",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("state_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("state_hash"),
    )
    op.create_index("ix_github_oauth_states_user_id", "github_oauth_states", ["user_id"])
    op.create_index("ix_github_oauth_states_expires_at", "github_oauth_states", ["expires_at"])

    op.create_table(
        "project_repositories",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("repository_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["repository_id"], ["repositories.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "project_id", "repository_id", name="uq_project_repository_owner_link"),
    )
    op.create_index("ix_project_repositories_user_id", "project_repositories", ["user_id"])
    op.create_index("ix_project_repositories_project_id", "project_repositories", ["project_id"])
    op.create_index("ix_project_repositories_repository_id", "project_repositories", ["repository_id"])
    op.create_index("ix_project_repositories_owner_project", "project_repositories", ["user_id", "project_id"])
    op.create_index("ix_project_repositories_owner_repository", "project_repositories", ["user_id", "repository_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("dedupe_key", sa.String(length=300), nullable=False),
        sa.Column("notification_type", sa.String(length=40), nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("entity_type", sa.String(length=20), nullable=True),
        sa.Column("entity_id", sa.Uuid(), nullable=True),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "dedupe_key", name="uq_notifications_user_dedupe"),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])
    op.create_index("ix_notifications_user_created", "notifications", ["user_id", "created_at"])
    op.create_index("ix_notifications_user_read", "notifications", ["user_id", "read_at"])

    op.create_table(
        "recent_accesses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("entity_type", sa.String(length=20), nullable=False),
        sa.Column("entity_id", sa.Uuid(), nullable=False),
        sa.Column("accessed_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("entity_type IN ('project', 'task')", name="ck_recent_accesses_valid_entity_type"),
        sa.ForeignKeyConstraint(["user_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_recent_accesses_user_id", "recent_accesses", ["user_id"])
    op.create_index("ix_recent_access_user_at", "recent_accesses", ["user_id", "accessed_at"])
    op.create_index("ix_recent_access_user_entity", "recent_accesses", ["user_id", "entity_type", "entity_id"], unique=True)

    op.create_table(
        "assistant_conversations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=True),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_assistant_conversations_user_id", "assistant_conversations", ["user_id"])
    op.create_index("ix_assistant_conversations_user_updated", "assistant_conversations", ["user_id", "updated_at"])

    op.create_table(
        "assistant_messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("conversation_id", sa.Uuid(), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("role IN ('user', 'assistant')", name="ck_assistant_messages_valid_role"),
        sa.ForeignKeyConstraint(["user_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["conversation_id"], ["assistant_conversations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_assistant_messages_user_id", "assistant_messages", ["user_id"])
    op.create_index("ix_assistant_messages_conversation_id", "assistant_messages", ["conversation_id"])
    op.create_index("ix_assistant_messages_conversation_created", "assistant_messages", ["conversation_id", "created_at"])

    if op.get_bind().dialect.name == "postgresql":
        op.execute("""
        DO $$
        BEGIN
          IF to_regprocedure('auth.uid()') IS NOT NULL THEN
            DROP POLICY IF EXISTS repositories_owner_policy ON repositories;
            CREATE POLICY repositories_owner_policy ON repositories USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
            ALTER TABLE github_oauth_states ENABLE ROW LEVEL SECURITY;
            ALTER TABLE project_repositories ENABLE ROW LEVEL SECURITY;
            ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
            ALTER TABLE recent_accesses ENABLE ROW LEVEL SECURITY;
            ALTER TABLE assistant_conversations ENABLE ROW LEVEL SECURITY;
            ALTER TABLE assistant_messages ENABLE ROW LEVEL SECURITY;
            CREATE POLICY github_oauth_states_owner_policy ON github_oauth_states USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
            CREATE POLICY project_repositories_owner_policy ON project_repositories USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
            CREATE POLICY notifications_owner_policy ON notifications USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
            CREATE POLICY recent_accesses_owner_policy ON recent_accesses USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
            CREATE POLICY assistant_conversations_owner_policy ON assistant_conversations USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
            CREATE POLICY assistant_messages_owner_policy ON assistant_messages USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
          END IF;
        END $$;
        """)


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute("""
        DO $$
        BEGIN
          IF to_regprocedure('auth.uid()') IS NOT NULL THEN
            DROP POLICY IF EXISTS assistant_messages_owner_policy ON assistant_messages;
            DROP POLICY IF EXISTS assistant_conversations_owner_policy ON assistant_conversations;
            DROP POLICY IF EXISTS recent_accesses_owner_policy ON recent_accesses;
            DROP POLICY IF EXISTS notifications_owner_policy ON notifications;
            DROP POLICY IF EXISTS project_repositories_owner_policy ON project_repositories;
            DROP POLICY IF EXISTS github_oauth_states_owner_policy ON github_oauth_states;
            DROP POLICY IF EXISTS repositories_owner_policy ON repositories;
            CREATE POLICY repositories_owner_policy ON repositories USING (EXISTS (SELECT 1 FROM integrations i WHERE i.id = integration_id AND i.user_id = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM integrations i WHERE i.id = integration_id AND i.user_id = auth.uid()));
          END IF;
        END $$;
        """)

    op.drop_index("ix_assistant_messages_conversation_created", table_name="assistant_messages")
    op.drop_index("ix_assistant_messages_conversation_id", table_name="assistant_messages")
    op.drop_index("ix_assistant_messages_user_id", table_name="assistant_messages")
    op.drop_table("assistant_messages")
    op.drop_index("ix_assistant_conversations_user_updated", table_name="assistant_conversations")
    op.drop_index("ix_assistant_conversations_user_id", table_name="assistant_conversations")
    op.drop_table("assistant_conversations")
    op.drop_index("ix_recent_access_user_entity", table_name="recent_accesses")
    op.drop_index("ix_recent_access_user_at", table_name="recent_accesses")
    op.drop_index("ix_recent_accesses_user_id", table_name="recent_accesses")
    op.drop_table("recent_accesses")
    op.drop_index("ix_notifications_user_read", table_name="notifications")
    op.drop_index("ix_notifications_user_created", table_name="notifications")
    op.drop_index("ix_notifications_user_id", table_name="notifications")
    op.drop_table("notifications")
    op.drop_index("ix_project_repositories_owner_repository", table_name="project_repositories")
    op.drop_index("ix_project_repositories_owner_project", table_name="project_repositories")
    op.drop_index("ix_project_repositories_repository_id", table_name="project_repositories")
    op.drop_index("ix_project_repositories_project_id", table_name="project_repositories")
    op.drop_index("ix_project_repositories_user_id", table_name="project_repositories")
    op.drop_table("project_repositories")
    op.drop_index("ix_github_oauth_states_expires_at", table_name="github_oauth_states")
    op.drop_index("ix_github_oauth_states_user_id", table_name="github_oauth_states")
    op.drop_table("github_oauth_states")
    op.drop_index("ix_integrations_user_id_id", table_name="integrations")
    op.drop_index("ix_repositories_user_id_id", table_name="repositories")
    op.drop_index("ix_repositories_user_id_full_name", table_name="repositories")
    op.drop_index("ix_repositories_user_id", table_name="repositories")
    with op.batch_alter_table("repositories") as batch:
        batch.drop_constraint("fk_repositories_user_id_profiles", type_="foreignkey")
        batch.drop_column("pushed_at")
        batch.drop_column("provider_updated_at")
        batch.drop_column("details_cached_at")
        batch.drop_column("details_cache")
        batch.drop_column("primary_language")
        batch.drop_column("description")
        batch.drop_column("user_id")
    op.drop_column("user_preferences", "project_milestone_reminders")
    op.drop_column("user_preferences", "task_due_reminders")
    op.drop_column("user_preferences", "notifications_enabled")
    op.drop_column("integrations", "repositories_etag")
    op.drop_column("integrations", "sync_error")
    op.drop_column("integrations", "sync_status")
    op.drop_column("integrations", "last_synced_at")
    op.drop_column("integrations", "github_user_id")
    op.drop_column("integrations", "github_login")
    op.drop_column("integrations", "refresh_token_expires_at")
    op.drop_column("integrations", "access_token_expires_at")
    op.drop_column("integrations", "refresh_token_ciphertext")
    op.drop_column("integrations", "access_token_ciphertext")
    op.drop_column("projects", "completed_at")
