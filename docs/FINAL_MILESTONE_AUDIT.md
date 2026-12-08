# Final milestone audit

Audit date: 2026-12-08. This review starts from commit `20e2812` and the milestone 2 codebase. Baseline backend, frontend, browser, production-build, and dependency-audit commands were run before changes.

## Critical bugs

- No critical regression was reproduced in the baseline suite: 31 backend tests, 16 frontend tests, and 2 browser tests passed.
- Readiness reports GitHub configured from the legacy App ID/private-key-file pair, although the implemented OAuth adapter is configured from client ID/secret/callback/encryption key. This can report the wrong state.

## Security issues

- Production configuration accepts insecure HTTP Supabase/frontend origins and wildcard CORS values; tighten validation before app startup.
- Owner checks are consistently applied in API repositories and JWTs are signature, issuer, audience, expiry, and subject checked. Additional regression tests are needed around production settings, export authorization, and public webhook inputs.
- RLS exists for user-owned tables, but several relationship tables rely on service checks instead of composite owner-matching foreign keys. Review and add database-level relationship constraints where practical.
- GitHub webhook secret validation and idempotent event processing are absent. The product scope remains read-only; webhook handling may only record bounded repository activity and must not mutate GitHub.
- No email provider is configured; notification delivery remains in-app and must remain opt-in if a provider is added later.

## Incomplete features

- Project/task/activity/analytics export and deterministic progress reports are not implemented.
- AI is limited to Q&A, task proposals, and weekly insights. Its project context omits recorded activity, provider retries are absent, and token/input bounds need tightening. The project specification does not authorize direct AI mutations, so any new task action must preserve the existing review-and-confirm step.
- GitHub sync is manual; webhook activity is absent. Issue/PR-to-task links are not in the current product scope.
- Team workspaces and collaboration are explicitly out of scope in `PROJECT_SPEC.md`; do not add them in this milestone.

## Performance issues

- Project/task lists and conversation history have bounded result counts, and GitHub data uses pagination/cache/ETags. The production bundle is route-split; the largest current chunks are approximately 244 kB raw (main) and 121 kB raw (shared UI), with the Supabase chunk approximately 219 kB raw.
- No measured database query plan or live PostgreSQL workload is available. Avoid speculative indexing; verify new export queries are owner-filtered, bounded, and ordered.
- Full browser coverage currently exercises only initial setup and a phone-sized viewport. Add workflow coverage for implemented export and existing core flows where configuration allows.

## UI/UX issues

- Existing routes are lazy-loaded and share a responsive shell. The baseline browser suite does not exercise authenticated pages because Supabase credentials are unavailable.
- Add clear feedback for data export and the final workflow paths; verify keyboard and mobile behavior with available browser tests.

## Deployment requirements

- `render.yaml` and Vercel SPA rewrites exist. A real PostgreSQL URL, Supabase project, frontend origin, and provider credentials are not available in this workspace.
- Production must reject placeholder database values, wildcard CORS, and insecure auth/redirect origins. Migrations are intentionally run as a separate operator-controlled step before serving traffic.
- Document HTTPS, migration, backup, health-check, secret-rotation, and rollback procedures. No production deployment or destructive migration will be attempted without configured infrastructure and authorization.

## Documentation gaps

- Existing README/API/architecture/progress/scope docs cover milestone 2, but the requested final security review, QA report, setup, deployment, API reference, and known-issues documents are missing.
- Update product scope and progress after the final features and tests are complete; distinguish offline verification from external-provider acceptance.

## Final disposition

All planned local implementation items were completed and their available offline checks passed:

1. Production configuration validation, health diagnostics, security headers and regression coverage are implemented.
2. Owner-scoped bounded exports/reports and responsive UI are implemented and tested, including CSV formula escaping and cross-owner denial.
3. AI project context includes bounded activity/history; model outputs are bounded/validated, provider timeout and transient server failures are handled, and task creation remains a separate explicit user action.
4. Optional GitHub webhook ingestion uses HMAC validation, a request size cap, schema validation, delivery/payload idempotency and selected safe activity/cache updates. No GitHub writes were added.
5. Required project, API, setup, deployment, security, QA, progress and known-issues documentation is present and updated.

## Remaining acceptance gaps

- No live PostgreSQL/Supabase/GitHub/Gemini credentials or deployment environment are configured; production-only behavior remains pending staging verification.
- Database performance has not been measured against a real PostgreSQL workload. Export queries are owner-scoped, ordered and limited to 2,000 rows per response.
- The browser suite covers configured-provider-independent setup flows only; authenticated full user workflows require a real Supabase test project.
- In-memory AI limits, lack of email/scheduler, and webhook delivery retention are tracked in [Known issues](KNOWN_ISSUES.md).

## Final verification

See [Final QA report](FINAL_QA_REPORT.md) for exact backend/frontend test, lint, build, migration, browser and dependency audit outcomes. The Git diff check and commit/push verification are completed at release time.
