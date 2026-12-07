# DevSphere progress

## Current status

Milestones 0–9 are complete and pushed to `origin/main`. Milestone 2 (phases 10–17) is implemented and has passed the offline verification below. Real PostgreSQL, Supabase, GitHub App, and Gemini credentials are not configured, so live service acceptance remains pending. No `.env` file or credential was added.

## Milestone 2 completed

- **GitHub:** GitHub App OAuth with hashed one-use 10-minute state; Fernet-encrypted server-side token storage/refresh; paginated repository sync, ETags, manual sync, short detail caching, timeouts/rate-limit/error handling; repository search/filter/paging, branch/commit/PR/issue details, project associations, and sync notifications.
- **Assistant:** Replaceable Gemini provider; owner-scoped project/task context; injection-aware instructions; persisted conversations; project Q&A; validated task proposals requiring a separate explicit create action; weekly AI insights with actual activity, overdue, blocked, completion, and 14-day stalled data; process-local per-user rate limit and analysis notifications.
- **Analytics/search:** Owner-scoped project and task totals, current task-based completion per project and progress distribution, status/priority, overdue/blocked counts, project/date filters, daily/weekly/monthly recorded activity; PostgreSQL full-text query functions and bounded categorized workspace results.
- **Notifications/productivity:** Deduplicated database notification history and preferences, task/milestone/project/GitHub/AI events, read/unread controls; recent project/task access; project-specific activity; task filter presets; global search shortcut; quick project/task creation; dashboard analytics and recent-access widgets.
- **Documentation/security:** Alembic feature migration, API contract, GitHub/Gemini setup guidance, architecture, scope gaps, and milestone tracking updated. New requests remain owner-scoped and external credentials remain backend-only.

## Verification

- Backend: `python -m pytest -q` — 31 passed; one upstream Starlette/httpx deprecation warning.
- Backend lint: `python -m ruff check app tests alembic` — passed.
- Migration: `alembic upgrade head` and `alembic check` against an isolated SQLite test database — passed; no metadata drift.
- Frontend: `npm run build` — passed.
- Frontend unit/component tests: `npm test -- --run` — 16 passed across 6 files, including search, analytics, assistant confirmation, integration state, and notification center/history.
- Browser tests: `npm run test:e2e` — 2 passed (unconfigured-auth state and 390px setup layout).
- Frontend dependency audit: `npm audit --audit-level=moderate` — 0 vulnerabilities.

## Live checks requiring real configuration

- PostgreSQL migration/readiness using the owner's configured database.
- Supabase signup, email verification, login, and JWT validation.
- GitHub App user consent, token refresh, live repository sync, and repository detail calls.
- Gemini chat and insight generation against a real API key/model.

## Known limits

- Reminder generation occurs when the in-app notification list is read; there is no background scheduler or email sender.
- Analytics cannot reconstruct activity before DevSphere began recording events.
- AI throttling is per-user per backend process; a shared limiter is needed before multi-worker global enforcement.
- GitHub webhooks, write operations, and deeper automation remain deferred.

See [Milestone 2 checklist](MILESTONE_2_PLAN.md), [API contract](API.md), and [scope gaps](SCOPE_GAPS.md).
