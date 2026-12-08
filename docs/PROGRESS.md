# DevSphere progress

## Current status

The final milestone implementation and local verification are complete. Supabase is connected and migrated; local ignored env files contain the supplied Supabase public client config and Gemini key. The backend still needs the owner's database password in its local `DATABASE_URL`, GitHub remains optional/unconfigured, Gemini model discovery works but generation timed out, and no deployment was performed. See [Final QA](FINAL_QA_REPORT.md) and [Known issues](KNOWN_ISSUES.md).

## Milestone 3 completed

- **Configuration and security:** production startup validates PostgreSQL/TLS and HTTPS auth/frontend/CORS configuration; CORS wildcards are rejected; health diagnostics use active adapter settings; production response/security headers and Vercel security headers are configured.
- **Database integrity:** new Alembic revision `4dc9a6e1f203` adds owner-matching constraints to repository associations and assistant messages and adds idempotent GitHub webhook delivery storage.
- **Exports/reports:** owner-scoped, paginated project/task/activity CSV/JSON downloads; analytics JSON snapshots; Markdown/JSON project reports; formula-safe CSV cells; UI feedback and bounded paging.
- **AI:** scoped selected-project tasks/activity plus bounded conversation history; untrusted-data boundaries; validated proposals that require separate user action; output limits, timeout/error handling and one retry on transient 5xx. Gemini 3.8 Flash is the default model; the adapter avoids legacy sampling parameters and flattens the transcript into one bounded user turn.
- **GitHub:** HMAC-SHA256 signature validation, 1 MB request cap, delivery/payload idempotency, safe activity/cache invalidation for selected events and installation revoke handling. GitHub operations remain read-only.
- **UI/docs:** responsive Reports & Exports feature and webhook configuration status; README, product spec, architecture, API reference, setup, deployment, security, QA and known-issues docs refreshed.
- **Scope:** team workspaces remain out of scope according to the original individual-user product specification.

## External integration check (2026-12-08)

- **Supabase:** project is active; Auth health returned HTTP 200. Applied Alembic schema through the connected Supabase integration and verified all application tables have RLS enabled. Supabase security, performance and health advisors report no current findings after optimizing owner policies. Restricted the existing `rls_auto_enable()` helper from direct `anon`/`authenticated` execution while leaving its DDL event trigger enabled.
- **Local configuration:** `backend/.env` contains the Supabase URL and Gemini key; `frontend/.env.local` contains the URL and publishable key. Both are ignored by Git. The database URL remains the template until the owner supplies the copied session-pooler URI and password locally.
- **Gemini:** key can list supported models, but minimal generation requests to both `gemini-3.8-flash` and `gemini-flash-latest` exceeded 75 seconds. The adapter now sets low thinking and a 75-second timeout. Live generation must be accepted before relying on the assistant.
- **GitHub:** remains optional and disconnected because no GitHub App OAuth values were supplied.

## Final offline verification

| Check | Result |
| --- | --- |
| Backend `python -m pytest -q` | 43 passed; one Starlette/httpx deprecation warning from the test client integration. |
| Backend `python -m ruff check app tests alembic` | Passed. |
| SQLite Alembic `upgrade head` → `check` → `downgrade -1` → `upgrade head` → `check` | Passed; both checks reported no metadata drift. |
| Frontend `npm test -- --run` | 17 passed across 7 files. |
| Frontend `npm run build` | Passed. |
| Frontend bundle secret scan | Passed; Gemini key is absent while the Supabase publishable key is present for browser auth. |
| Browser `npm run test:e2e` | 2 passed (unconfigured-auth state and phone-sized setup layout). |
| Frontend `npm audit --audit-level=moderate` | 0 vulnerabilities. |
| Final diff whitespace/security review | `git diff --check` passed; credentials are in ignored local env files and are absent from tracked changes. |

Backend tests use SQLite and injected auth/provider adapters where applicable. The connected Supabase schema was checked live, but the FastAPI process still needs `DATABASE_URL` before database-backed readiness or authenticated account flows can be exercised locally.

## Pending external acceptance

- Add the Supabase session-pooler connection string to local `backend/.env` and verify FastAPI readiness.
- Verify Supabase signup/email confirmation/login/token lifecycle and redirect settings with a test account.
- Verify GitHub App consent, read-only repository operations, live webhook delivery and revocation.
- Resolve Gemini generation timeout with the provider account/service, then verify the assistant against a real project.
- Deploy staging first, perform authenticated smoke tests, then schedule production release.

## Operational and product limits

- Notifications remain in-app; deadline/milestone reminders are generated when the feed is read. No email provider or backend scheduler is configured.
- Analytics cannot reconstruct events from before DevSphere recorded them.
- AI throttling is process-local, not global across backend workers.
- Webhook delivery records currently have no scheduled retention job.
- GitHub event handling does not sync all repositories or mutate GitHub.
- Authenticated full browser workflows remain untested because no Supabase credentials are configured.

See [API reference](API_REFERENCE.md), [Security audit](SECURITY_AUDIT.md), [Setup](SETUP.md), [Deployment](DEPLOYMENT.md), [Known issues](KNOWN_ISSUES.md) and [Scope gaps](SCOPE_GAPS.md).
