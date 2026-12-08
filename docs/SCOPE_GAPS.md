# Scope gaps and operational assumptions

| Gap | Current behavior | Follow-up |
| --- | --- | --- |
| Staging database-role behavior remains unverified | Local Session pooler access works; `SELECT 1`, Alembic revision `d81385bb5421` and FastAPI readiness pass. | Verify TLS, migrations, RLS and backup/restore under the staging app role before deployment. |
| Supabase Auth credentials are configured, but a real account flow is not yet verified | Project URL and publishable key respond successfully; the frontend accepts the new publishable key and legacy anon key name. | Use a test account to verify email confirmation, sign-in, JWT verification and authenticated browser flows. |
| GitHub App credentials/consent are unavailable | OAuth, encrypted token storage, read-only sync/details, project links and HMAC webhook handling are implemented with test adapters. | Set OAuth variables and generated Fernet key; install a read-only App; verify live sync, webhook events and revoked access. |
| Real project-context assistant behavior remains unverified | A minimal generation succeeded through the adapter with `gemini-2.5-flash`; the adapter, project context, bounded transcript, task proposal flow and insight endpoint are implemented. | Verify Q&A and proposal quality against a real project before relying on the assistant. |
| Historical project/task events predate DevSphere activity | Analytics reports current saved states and real recorded events; no prior event backfill exists. | No backfill is planned unless the product later requires imported history. |
| Reminder delivery while the user is away | Reminders are generated when the in-app notification feed is fetched and deduplicated. | Add a scheduler only if background reminders become a product requirement. |
| AI rate limiting is process-local | The current limit is six provider calls per user per minute per API process. | Use a shared limiter before relying on the limit across multiple workers/replicas. |
| Webhook delivery history has no scheduled retention | Delivery ID/payload digest metadata is stored for idempotency; raw bodies are not stored. | Define and implement an operational retention policy before sustained high-volume webhook use. |
| Authenticated browser acceptance is unverified | Browser E2E coverage is limited to unconfigured-auth state and a phone-sized setup layout. | Add configured staging credentials through secure test secrets and run authenticated Playwright flows. |
| Deployment is not performed | Render/Vercel deployment configuration and operator steps exist; no infrastructure is configured here. | Stage with real HTTPS origins and database, verify migration/backup and run smoke checks. |

Team collaboration remains outside the original individual-user scope. No provider success, external credential or deployed state is fabricated.
