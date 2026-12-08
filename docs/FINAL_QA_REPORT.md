# Final milestone QA report

Date: 2026-12-08

## Status

Milestone 3 implementation and offline verification are complete after the final test run below. Production acceptance is still pending real infrastructure and provider credentials. This report does not claim that Supabase, PostgreSQL, GitHub, Gemini or a production deployment was live-tested.

## Implemented and offline-verified

- Added owner-scoped JSON/CSV exports for projects, tasks and activity; selected analytics exports; project reports in Markdown/JSON; CSV formula escaping; bounded paging and result metadata.
- Added signed, body-bounded, idempotent GitHub webhook receipt for selected repository and installation events. The handler only invalidates cached metadata, records safe activity on linked projects and records access revocation; it does not perform GitHub writes.
- Strengthened composite owner-matching database constraints and recorded webhook deliveries with a new Alembic revision.
- Added bounded project/task/activity context to AI calls; kept stored content untrusted and task suggestions explicit, validated proposals. The Gemini adapter has output bounds, timeout handling and a single retry for transient server errors. The model default and request parameters were aligned with current supported Gemini guidance.
- Added production checks for PostgreSQL TLS, HTTPS auth/frontend/CORS origins, explicit CORS allow-lists, security response headers, and accurate optional-provider readiness.
- Added a responsive Reports & Exports route and integration webhook status display.
- Added setup, deployment, API, security, QA and known-issues documentation; refreshed scope, architecture and progress docs.

## Database and API

- New revision `4dc9a6e1f203` follows `c27a91f36e02`; it adds same-owner foreign keys, conversation ownership integrity, and `github_webhook_deliveries`.
- New APIs: `/api/v1/exports/projects`, `/tasks`, `/activity`, `/analytics`, `/projects/{project_id}/report`; public HMAC-protected `POST /api/v1/integrations/github/webhook`.
- Private APIs continue to derive ownership from the Supabase JWT. The webhook is public by necessity but accepts events only with a valid configured HMAC signature.

## Integration status

- Supabase Auth: implemented; live authentication remains unverified without project URL and keys.
- PostgreSQL: supported; local test suites use SQLite. No live PostgreSQL connection is configured.
- GitHub App: OAuth/read-only sync and signed webhook handling implemented; live authorization and webhook delivery remain unverified.
- Gemini: replaceable adapter implemented, mock-tested and backend-only; live generation remains unverified without a key.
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
| Browser `npm run test:e2e` | 2 passed. |
| Frontend `npm audit --audit-level=moderate` | 0 vulnerabilities. |
| `git diff --check` | Passed after the final documentation and code review. Only `.env.example` templates are present; no local `.env` file or credential was added. |

## Deployment and manual setup remaining

No deployment was performed. The owner must configure a real TLS PostgreSQL URL, Supabase project and allowed redirects, exact HTTPS frontend/CORS origins, and optional GitHub/Gemini credentials. Follow [Deployment](DEPLOYMENT.md) and [Setup](SETUP.md), including a database backup and migration run before directing traffic.

## Known issues

See [Known issues](KNOWN_ISSUES.md) for provider acceptance gaps, webhook cleanup, in-memory AI rate limiting, historical analytics limitations, lack of email/scheduling and authenticated E2E constraints.
