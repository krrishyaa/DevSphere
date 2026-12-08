"""avoid per-row auth function calls in Supabase RLS policies

Revision ID: d81385bb5421
Revises: 4dc9a6e1f203
Create Date: 2026-12-08
"""
from collections.abc import Sequence

from alembic import op

revision: str = "d81385bb5421"
down_revision: str | None = "4dc9a6e1f203"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


_OPTIMIZED_POLICIES = """
DROP POLICY IF EXISTS activities_owner_policy ON activities;
CREATE POLICY activities_owner_policy ON activities USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS assistant_conversations_owner_policy ON assistant_conversations;
CREATE POLICY assistant_conversations_owner_policy ON assistant_conversations USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS assistant_messages_owner_policy ON assistant_messages;
CREATE POLICY assistant_messages_owner_policy ON assistant_messages USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS github_oauth_states_owner_policy ON github_oauth_states;
CREATE POLICY github_oauth_states_owner_policy ON github_oauth_states USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS integrations_owner_policy ON integrations;
CREATE POLICY integrations_owner_policy ON integrations USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS notifications_owner_policy ON notifications;
CREATE POLICY notifications_owner_policy ON notifications USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS profiles_owner_policy ON profiles;
CREATE POLICY profiles_owner_policy ON profiles USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
DROP POLICY IF EXISTS project_repositories_owner_policy ON project_repositories;
CREATE POLICY project_repositories_owner_policy ON project_repositories USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS projects_owner_policy ON projects;
CREATE POLICY projects_owner_policy ON projects USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS recent_accesses_owner_policy ON recent_accesses;
CREATE POLICY recent_accesses_owner_policy ON recent_accesses USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS repositories_owner_policy ON repositories;
CREATE POLICY repositories_owner_policy ON repositories USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS tasks_owner_policy ON tasks;
CREATE POLICY tasks_owner_policy ON tasks USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS preferences_owner_policy ON user_preferences;
CREATE POLICY preferences_owner_policy ON user_preferences USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
"""

_ORIGINAL_POLICIES = """
DROP POLICY IF EXISTS activities_owner_policy ON activities;
CREATE POLICY activities_owner_policy ON activities USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS assistant_conversations_owner_policy ON assistant_conversations;
CREATE POLICY assistant_conversations_owner_policy ON assistant_conversations USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS assistant_messages_owner_policy ON assistant_messages;
CREATE POLICY assistant_messages_owner_policy ON assistant_messages USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS github_oauth_states_owner_policy ON github_oauth_states;
CREATE POLICY github_oauth_states_owner_policy ON github_oauth_states USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS integrations_owner_policy ON integrations;
CREATE POLICY integrations_owner_policy ON integrations USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS notifications_owner_policy ON notifications;
CREATE POLICY notifications_owner_policy ON notifications USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS profiles_owner_policy ON profiles;
CREATE POLICY profiles_owner_policy ON profiles USING (id = auth.uid()) WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS project_repositories_owner_policy ON project_repositories;
CREATE POLICY project_repositories_owner_policy ON project_repositories USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS projects_owner_policy ON projects;
CREATE POLICY projects_owner_policy ON projects USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS recent_accesses_owner_policy ON recent_accesses;
CREATE POLICY recent_accesses_owner_policy ON recent_accesses USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS repositories_owner_policy ON repositories;
CREATE POLICY repositories_owner_policy ON repositories USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS tasks_owner_policy ON tasks;
CREATE POLICY tasks_owner_policy ON tasks USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS preferences_owner_policy ON user_preferences;
CREATE POLICY preferences_owner_policy ON user_preferences USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
"""


def _replace_policies(sql: str) -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            "DO $$ BEGIN IF to_regprocedure('auth.uid()') IS NOT NULL THEN "
            + sql
            + " END IF; END $$;"
        )


def upgrade() -> None:
    _replace_policies(_OPTIMIZED_POLICIES)


def downgrade() -> None:
    _replace_policies(_ORIGINAL_POLICIES)
