# DevSphere progress

## Current status

The final milestone's local implementation and offline verification are complete. No `.env` file, provider credential, live external response, or production deployment was added. PostgreSQL/Supabase/GitHub/Gemini and production acceptance still require the owner's infrastructure and real configuration. See [Final QA](FINAL_QA_REPORT.md) and [Known issues](KNOWN_ISSUES.md).

## Milestone 3 completed

- **Configuration and security:** production startup validates PostgreSQL/TLS and HTTPS auth/frontend/CORS configuration; CORS wildcards are rejected; health diagnostics use active adapter settings; production response/security headers and Vercel security headers are configured.
- **Database integrity:** new Alembic revision `4dc9a6e1f203` adds owner-matching constraints to repository associations and assistant messages and adds idempotent GitHub webhook delivery storage.
- **Exports/reports:** owner-scoped, paginated project/task/activity CSV/JSON downloads; analytics JSON snapshots; Markdown/JSON project reports; formula-safe CSV cells; UI feedback and bounded paging.
- **AI:** scoped selected-project tasks/activity plus bounded conversation history; untrusted-data boundaries; validated proposals that require separate user action; output limits, timeout/error handling and one retry on transient 5xx. Gemini 3.8 Flash is the default model; the adapter avoids legacy sampling parameters and flattens the transcript into one bounded user turn.
- **GitHub:** HMAC-SHA256 signature validation, 1 MB request cap, delivery/payload idempotency, safe activity/cache invalidation for selected events and installation revoke handling. GitHub operations remain read-only.
- **UI/docs:** responsive Reports & Exports feature and webhook configuration status; README, product spec, architecture, API reference, setup, deployment, security, QA and known-issues docs refreshed.
- **Scope:** team workspaces remain out of scope according to the original individual-user product specification.

## Final offline verification

| Check | Result |
| --- | --- |
| Backend `python -m pytest -q` | 43 passed; one Starlette/httpx deprecation warning from the test client integration. |
| Backend `python -m ruff check app tests alembic` | Passed. |
| SQLite Alembic `upgrade head` → `check` → `downgrade -1` → `upgrade head` → `check` | Passed; both checks reported no metadata drift. |
| Frontend `npm test -- --run` | 17 passed across 7 files. |
| Frontend `npm run build` | Passed. |
| Browser `npm run test:e2e` | 2 passed (unconfigured-auth state and phone-sized setup layout). |
| Frontend `npm audit --audit-level=moderate` | 0 vulnerabilities. |
| Final diff whitespace/security review | `git diff --check` passed; only `.env.example` templates are present, with no local `.env` or credential added. |

Tests use SQLite and injected auth/provider adapters where applicable. They do not verify production PostgreSQL behavior or live third-party account flows.

## Pending external acceptance

- Configure and verify the owner's real TLS PostgreSQL connection, production migration, backups and readiness.
- Verify Supabase signup/email confirmation/login/token lifecycle and redirect settings.
- Verify GitHub App consent, read-only repository operations, live webhook delivery and revocation.
- Verify Gemini calls with a real key, chosen model and account limits.
- Deploy staging first, perform authenticated smoke tests, then schedule production release.

## Operational and product limits

- Notifications remain in-app; deadline/milestone reminders are generated when the feed is read. No email provider or backend scheduler is configured.
- Analytics cannot reconstruct events from before DevSphere recorded them.
- AI throttling is process-local, not global across backend workers.
- Webhook delivery records currently have no scheduled retention job.
- GitHub event handling does not sync all repositories or mutate GitHub.
- Authenticated full browser workflows remain untested because no Supabase credentials are configured.

See [API reference](API_REFERENCE.md), [Security audit](SECURITY_AUDIT.md), [Setup](SETUP.md), [Deployment](DEPLOYMENT.md), [Known issues](KNOWN_ISSUES.md) and [Scope gaps](SCOPE_GAPS.md).
