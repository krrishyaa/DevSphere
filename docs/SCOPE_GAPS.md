# Scope gaps and operational assumptions

| Gap | Current behavior | Follow-up |
| --- | --- | --- |
| PostgreSQL infrastructure is not configured in this workspace | PostgreSQL is the supported application database; local backend tests and migration cycle use SQLite. | Configure the owner's TLS PostgreSQL URL; take a backup, run migrations and verify readiness in staging. |
| Supabase project credentials are unavailable | Supabase email auth/JWT verification are implemented; the frontend displays setup state when values are absent. | Set `SUPABASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; verify email and token flows. |
| GitHub App credentials/consent are unavailable | OAuth, encrypted token storage, read-only sync/details, project links and HMAC webhook handling are implemented with test adapters. | Set OAuth variables and generated Fernet key; install a read-only App; verify live sync, webhook events and revoked access. |
| Gemini API key/model access is unavailable | Replaceable backend adapter, project context, bounded transcript, task proposal flow and insight endpoint are implemented and mock-tested. | Set `GEMINI_API_KEY`; verify the configured model against a real project and account. |
| Historical project/task events predate DevSphere activity | Analytics reports current saved states and real recorded events; no prior event backfill exists. | No backfill is planned unless the product later requires imported history. |
| Reminder delivery while the user is away | Reminders are generated when the in-app notification feed is fetched and deduplicated. | Add a scheduler only if background reminders become a product requirement. |
| AI rate limiting is process-local | The current limit is six provider calls per user per minute per API process. | Use a shared limiter before relying on the limit across multiple workers/replicas. |
| Webhook delivery history has no scheduled retention | Delivery ID/payload digest metadata is stored for idempotency; raw bodies are not stored. | Define and implement an operational retention policy before sustained high-volume webhook use. |
| Authenticated browser acceptance is unverified | Browser E2E coverage is limited to unconfigured-auth state and a phone-sized setup layout. | Add configured staging credentials through secure test secrets and run authenticated Playwright flows. |
| Deployment is not performed | Render/Vercel deployment configuration and operator steps exist; no infrastructure is configured here. | Stage with real HTTPS origins and database, verify migration/backup and run smoke checks. |

Team collaboration remains outside the original individual-user scope. No provider success, external credential or deployed state is fabricated.
