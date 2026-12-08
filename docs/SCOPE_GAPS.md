# Scope gaps and operational assumptions

| Gap | Current behavior | Follow-up |
| --- | --- | --- |
| Supabase schema is applied; the backend runtime URL/password are unavailable locally | Supabase project is active and all app tables have RLS enabled. | Set a local `DATABASE_URL` from the project Connect dialog to run the backend and verify readiness. |
| Supabase Auth credentials are configured, but a real account flow is not yet verified | Project URL and publishable key respond successfully; the frontend accepts the new publishable key and legacy anon key name. | Use a test account to verify email confirmation, sign-in, JWT verification and authenticated browser flows. |
| GitHub App credentials/consent are unavailable | OAuth, encrypted token storage, read-only sync/details, project links and HMAC webhook handling are implemented with test adapters. | Set OAuth variables and generated Fernet key; install a read-only App; verify live sync, webhook events and revoked access. |
| Gemini model access is validated, but generation timed out on both tested model aliases | Replaceable backend adapter, project context, bounded transcript, task proposal flow and insight endpoint are implemented; requests use low thinking and a 75-second timeout. | Investigate provider/account generation latency before relying on the assistant. |
| Historical project/task events predate DevSphere activity | Analytics reports current saved states and real recorded events; no prior event backfill exists. | No backfill is planned unless the product later requires imported history. |
| Reminder delivery while the user is away | Reminders are generated when the in-app notification feed is fetched and deduplicated. | Add a scheduler only if background reminders become a product requirement. |
| AI rate limiting is process-local | The current limit is six provider calls per user per minute per API process. | Use a shared limiter before relying on the limit across multiple workers/replicas. |
| Webhook delivery history has no scheduled retention | Delivery ID/payload digest metadata is stored for idempotency; raw bodies are not stored. | Define and implement an operational retention policy before sustained high-volume webhook use. |
| Authenticated browser acceptance is unverified | Browser E2E coverage is limited to unconfigured-auth state and a phone-sized setup layout. | Add configured staging credentials through secure test secrets and run authenticated Playwright flows. |
| Deployment is not performed | Render/Vercel deployment configuration and operator steps exist; no infrastructure is configured here. | Stage with real HTTPS origins and database, verify migration/backup and run smoke checks. |

Team collaboration remains outside the original individual-user scope. No provider success, external credential or deployed state is fabricated.
