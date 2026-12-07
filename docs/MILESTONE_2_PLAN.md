# Milestone 2 implementation checklist

## Baseline audit

- [x] Confirmed starting branch and first-milestone commit were clean and tracked `origin/main`.
- [x] Read `PROJECT_SPEC.md`, `ARCHITECTURE.md`, `PROGRESS.md`, and `SCOPE_GAPS.md`.
- [x] Ran baseline backend, frontend, browser, build, lint, and dependency-audit checks.
- [x] Verified unconfigured-auth setup behavior; documented live provider/database checks requiring credentials.
- [x] Established a phase-by-phase plan before feature implementation.

## Phase 10 — GitHub integration

- [x] Owner-bound GitHub App OAuth with hashed, one-use, expiring state.
- [x] Fernet encryption for backend token storage and token refresh.
- [x] Paginated API adapter, safe timeouts/retries, ETag sync, rate-limit handling, and typed external payload validation.
- [x] Repository browsing/search/filter/page, cached branch/commit/PR/issue details, and project associations.
- [x] Explicit mock adapter tests and disconnected/unconfigured UI states.
- [ ] Real account authorization and live repository sync (requires owner GitHub App configuration).

## Phase 11 — AI assistant

- [x] Provider protocol and optional backend Gemini implementation.
- [x] Owner-scoped project/task context, untrusted-data instruction boundary, and bounded per-user request rate.
- [x] Persisted conversation history and assistant interface with loading/error/provider-disabled states.
- [x] Validated task suggestions persist only after a separate user task-create action.
- [x] Weekly project insight endpoint with recorded activity, deadline, blocked-work, completion, and 14-day stalled signal.
- [x] Mock provider, failure redaction, ownership, persisted-chat, and no-implicit-mutation tests.
- [ ] Real Gemini chat/insight generation (requires owner API key).

## Phase 12 — Analytics

- [x] Owner-scoped date/project filters and current project/task counts from database records.
- [x] Status, priority, overdue, blocked, and recorded completion/activity trends.
- [x] Responsive charts, filter controls, accurate empty states, and dashboard metrics.
- [x] API calculation and cross-owner tests.

## Phase 13 — Search

- [x] Permission-aware PostgreSQL full-text query and SQLite test adapter for projects, tasks, repositories, and activity.
- [x] Debounced categorized results, preview, direct record navigation, global shortcut, and no-result state.
- [x] Ownership/API and frontend rendering tests.

## Phase 14 — Notifications

- [x] Persisted owner-scoped notification records and preferences.
- [x] Real task deadline/overdue, project milestone/completion, GitHub sync/error, and AI-analysis events with deduplication.
- [x] Notification center, unread badge, history, mark-read/mark-all, and preference controls.
- [x] Deduplication, preference, and ownership tests.
- [x] No automatic email sender; reminders generate on feed reads and the shell polls while open.

## Phase 15 — Productivity

- [x] Owner-scoped recently accessed project/task records and dashboard widget.
- [x] Existing quick project/task create flows linked from the dashboard.
- [x] Project-specific activity timeline and task filter presets.
- [x] Global search keyboard shortcut and notification navigation.

## Phase 16 — Backend quality

- [x] Typed request/response schemas, bounded input and pagination, scoped repository queries, and relevant indexes.
- [x] External-call timeouts/retries and safe provider errors.
- [x] Transactional project/task/activity updates and structured secret-safe logging.
- [x] AI request throttling without additional infrastructure.

## Phase 17 — Testing, security, documentation

- [x] Backend API/provider tests cover new flows, error behavior, and cross-owner access.
- [x] Frontend component tests cover search, analytics, assistant, integration states, and notifications.
- [x] Full backend/frontend test, build, browser, lint, migration-drift, and dependency-audit checks passed.
- [x] Updated setup, API, architecture, project scope, progress, and known gaps documentation.
- [ ] Live PostgreSQL, Supabase, GitHub, and Gemini checks (credential-dependent).

Provider credentials remain optional for unrelated core development. No credentials or production responses were fabricated.
