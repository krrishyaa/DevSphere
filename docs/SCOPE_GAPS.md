# Scope gaps and operational assumptions

| Gap | Current behavior | Follow-up needed |
| --- | --- | --- |
| PostgreSQL credentials/database name are not configured in this workspace | Runtime still requires a real PostgreSQL `DATABASE_URL`; isolated SQLite is used for tests and migration checks | Configure the owner's intended PostgreSQL URL, then run `alembic upgrade head` and verify readiness against it |
| Supabase project credentials are unavailable | Browser auth and JWT verification are implemented; auth setup state remains explicit | Set real `SUPABASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`; verify email and JWT flows |
| GitHub App credentials and installation consent are unavailable | OAuth, encrypted token storage, sync, repository detail APIs, and explicit test adapter are implemented; no live account is represented | Set the GitHub App ID/secret/callback and Fernet key, install it with read-only permissions, and verify real sync |
| Gemini API key is unavailable | Assistant/provider code, persisted conversations, proposal flow, weekly-insight endpoint, and isolated mock tests are implemented; UI reports Gemini as unconfigured | Set `GEMINI_API_KEY` (and optional `GEMINI_MODEL`) and verify provider generation with a real account |
| Historical project/task activity predates DevSphere event recording | Analytics shows actual current states and recorded activity trends; older trend periods are not backfilled | No backfill is planned unless the product later requires imported history |
| Reminder scheduling | Due-task and milestone reminders are generated and deduplicated when the notification feed is read; the shell polls while open | A background scheduler is a future deployment choice if reminders must arrive while users are away |
| AI request throttling uses process memory | Six provider calls per user per minute per backend process | Add a shared limiter before running multiple workers if global enforcement is required |
| GitHub webhook updates | Integration supports manual sync and conditional reads; no webhook endpoint is configured | Deferred until event-driven sync is needed; no signature verification is applicable without a webhook |

No provider credentials or external service responses are fabricated. The pending live checks do not block local feature development or the isolated test adapters.
