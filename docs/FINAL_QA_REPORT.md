# Final milestone QA report

Date: 2026-12-08

## Status

Milestone 3 implementation and local verification are complete after the test run below. Supabase Auth health, schema migrations and database advisors were checked live. The local FastAPI process still lacks a database connection string/password, no account flow has been completed, Gemini generation timed out, GitHub is unconfigured, and no production deployment was performed.

## Implemented and offline-verified

- Added owner-scoped JSON/CSV exports for projects, tasks and activity; selected analytics exports; project reports in Markdown/JSON; CSV formula escaping; bounded paging and result metadata.
- Added signed, body-bounded, idempotent GitHub webhook receipt for selected repository and installation events. The handler only invalidates cached metadata, records safe activity on linked projects and records access revocation; it does not perform GitHub writes.
- Strengthened composite owner-matching database constraints and recorded webhook deliveries with a new Alembic revision.
- Added an Alembic revision that wraps Supabase `auth.uid()` policy calls in scalar selects to avoid per-row initialization work.
- Added bounded project/task/activity context to AI calls; kept stored content untrusted and task suggestions explicit, validated proposals. The Gemini adapter has output bounds, timeout handling and a single retry for transient server errors. The model default and request parameters were aligned with current supported Gemini guidance.
- Added production checks for PostgreSQL TLS, HTTPS auth/frontend/CORS origins, explicit CORS allow-lists, security response headers, and accurate optional-provider readiness.
- Added a responsive Reports & Exports route and integration webhook status display.
- Added setup, deployment, API, security, QA and known-issues documentation; refreshed scope, architecture and progress docs.

## Database and API

- New revision `4dc9a6e1f203` follows `c27a91f36e02`; it adds same-owner foreign keys, conversation ownership integrity, and `github_webhook_deliveries`.
- New APIs: `/api/v1/exports/projects`, `/tasks`, `/activity`, `/analytics`, `/projects/{project_id}/report`; public HMAC-protected `POST /api/v1/integrations/github/webhook`.
- Private APIs continue to derive ownership from the Supabase JWT. The webhook is public by necessity but accepts events only with a valid configured HMAC signature.

## Integration status

- Supabase Auth: project URL and publishable key are configured locally; Auth health returned HTTP 200. Signup, confirmation, login and JWT flow still need a test account.
- PostgreSQL: the connected Supabase project is active; Alembic schema revisions are applied, all app tables have RLS enabled, and current Supabase security/performance/health advisors show no findings. The local backend still needs `DATABASE_URL` before it can start against this database.
- GitHub App: OAuth/read-only sync and signed webhook handling implemented; live authorization and webhook delivery remain unverified.
- Gemini: key is accepted for model discovery, but live generation timed out after 75 seconds on both the configured model and the provider's latest alias.
- Notifications: in-app only; no email provider or scheduler.
- Team collaboration: intentionally out of scope per the product specification.

## Test/build results

Record the final command outputs here after running the exact checks for this commit:

| Check | Result |
| --- | --- |
| Backend `python -m pytest -q` | 43 passed; one upstream Starlette/httpx test-client deprecation warning. |
| Backend `python -m ruff check app tests alembic` | Passed. |
| SQLite migration upgrade/check/downgrade/upgrade | Passed; no metadata drift before/after round trip. |
| Frontend `npm test -- --run` | 17 passed across 7 files. |
| Frontend `npm run build` | Passed. |
| Frontend bundle secret scan | Passed; Gemini key is absent while the Supabase publishable key is present for browser auth. |
| Browser `npm run test:e2e` | 2 passed. |
| Frontend `npm audit --audit-level=moderate` | 0 vulnerabilities. |
| `git diff --check` | Passed after the final documentation and code review. Local credentials remain in ignored env files and are absent from tracked changes. |

## Deployment and manual setup remaining

No deployment was performed. For local use, the owner must add the session-pooler URL and database password to ignored `backend/.env`, then finish a test-account auth flow. Follow [Setup](SETUP.md). Production work remains separate and deferred.

## Known issues

See [Known issues](KNOWN_ISSUES.md) for provider acceptance gaps, webhook cleanup, in-memory AI rate limiting, historical analytics limitations, lack of email/scheduling and authenticated E2E constraints.
