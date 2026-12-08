# DevSphere progress

## Current status

The final milestone implementation and local integration checks are complete. The ignored local env files now connect the backend to Supabase PostgreSQL, Supabase Auth and Gemini; FastAPI readiness passes. GitHub remains optional/unconfigured, account-level auth flows still need a test account, and no deployment was performed. See [Final QA](FINAL_QA_REPORT.md) and [Known issues](KNOWN_ISSUES.md).

## Visual frontend pass (2026-12-08)

- Reworked the authenticated shell and Overview screen with a custom signal-room visual system: ink surfaces, lime/cyan signal accents, ambient grid, pointer-reactive glow, orbiting hero core, animated signal bars, elevated data panels and responsive mobile fallbacks.
- Preserved all routes, API calls, navigation destinations, form handlers, empty states and authenticated data behavior.
- Added a single 401 refresh-and-retry path in the frontend API client so a stale Supabase access token can recover without requiring a full page refresh.
- Frontend verification: Vitest 17 passed; production build passed; `git diff --check` passed. Hallmark sloplint still reports legacy stylesheet findings outside the new design layer and could not run its render tier because Puppeteer is not installed locally.

## Human copy and motion pass (2026-12-08)

- Replaced product-language filler with plain, workbench-style copy across the shell, overview, auth/setup, projects, tasks, loading, and error states.
- Shifted the visual system toward warm paper, copper, sage and graphite tones; added a user-controlled hero lens (orbit, trace, quiet), ambient motes, orbit motion and a custom loading deck.
- Added reduced-motion fallbacks and kept the interaction layer keyboard-visible and route/API behavior unchanged.
- Frontend verification: Vitest 17 passed; production build passed; `git diff --check` passed.

## Auth session cleanup (2026-12-08)

- Changed browser logout to Supabase local scope so an expired access token or unavailable revoke request cannot keep the current device signed in.
- Auth state now clears explicitly, and both the account menu and Settings sign-out paths clear React Query data and route to `/login` in a `finally` block.
- Added regression coverage for local-session cleanup when server-side revoke reports an error. Frontend verification: Vitest 18 passed; production build passed; `git diff --check` passed.

## Expired-token recovery (2026-12-08)

- The API client now signs out the local Supabase session after a final 401, including when refresh fails, so stale tokens cannot leave the workspace stranded.
- Auth failures use a session handoff state instead of the generic “This didn’t load” panel; the user is routed back to sign-in by the existing auth guard.
- Added regression coverage for final-401 cleanup and the expired-session UI. Frontend verification: Vitest 20 passed; production build passed; `git diff --check` passed.

## Stability audit (2026-12-08)

- Isolated test settings from developer `.env` credentials in test and production-validation modes so disabled-integration and missing-configuration cases remain deterministic.
- Moved Playwright to an isolated port with Vite lock bypass so it can run alongside the normal dev server without reusing a stale authenticated process.
- Full verification: backend Pytest 43 passed, Ruff passed, Alembic reported no metadata drift, frontend Vitest 20 passed, production build passed, Playwright 2 passed, and `npm audit --audit-level=moderate` reported 0 vulnerabilities.
- Live browser check stayed on `/login` for 2.5 seconds with no console errors or navigation churn.

## Milestone 3 completed

- **Configuration and security:** production startup validates PostgreSQL/TLS and HTTPS auth/frontend/CORS configuration; CORS wildcards are rejected; health diagnostics use active adapter settings; production response/security headers and Vercel security headers are configured.
- **Database integrity:** new Alembic revision `4dc9a6e1f203` adds owner-matching constraints to repository associations and assistant messages and adds idempotent GitHub webhook delivery storage.
- **Exports/reports:** owner-scoped, paginated project/task/activity CSV/JSON downloads; analytics JSON snapshots; Markdown/JSON project reports; formula-safe CSV cells; UI feedback and bounded paging.
- **AI:** scoped selected-project tasks/activity plus bounded conversation history; untrusted-data boundaries; validated proposals that require separate user action; output limits, timeout/error handling and one retry on transient 5xx. Gemini 2.5 Flash is the verified default; the adapter flattens the transcript into one bounded user turn.
- **GitHub:** HMAC-SHA256 signature validation, 1 MB request cap, delivery/payload idempotency, safe activity/cache invalidation for selected events and installation revoke handling. GitHub operations remain read-only.
- **UI/docs:** responsive Reports & Exports feature and webhook configuration status; README, product spec, architecture, API reference, setup, deployment, security, QA and known-issues docs refreshed.
- **Scope:** team workspaces remain out of scope according to the original individual-user product specification.

## External integration check (2026-12-08)

- **Supabase:** project is active; Auth health returned HTTP 200. Applied Alembic schema through the connected Supabase integration and verified all application tables have RLS enabled. Supabase security, performance and health advisors report no current findings after optimizing owner policies. Restricted the existing `rls_auto_enable()` helper from direct `anon`/`authenticated` execution while leaving its DDL event trigger enabled.
- **Local configuration:** `backend/.env` contains the Supabase URL, Gemini key and TLS-required Session pooler URL; `frontend/.env.local` contains the URL and publishable key. Both are ignored by Git. All active and example env files pass syntax checks.
- **Database/API:** read-only `SELECT 1` succeeds, Alembic reports `d81385bb5421`, and `/health/ready` returns HTTP 200 with database connected and auth configured.
- **Supabase Auth:** configured frontend health endpoint returned HTTP 200. Signup, email confirmation, login and JWT lifecycle still need a test account.
- **Gemini:** model discovery succeeds. `gemini-3.8-flash` returned HTTP 503 during the live check; `gemini-2.5-flash` succeeded through the DevSphere adapter and is now the local and documented default.
- **GitHub:** remains optional and disconnected because no GitHub App OAuth values were supplied.

## Final verification

| Check | Result |
| --- | --- |
| Backend `python -m pytest -q` | 43 passed; one Starlette/httpx deprecation warning from the test client integration. |
| Backend `python -m ruff check .` | Passed. |
| SQLite Alembic `upgrade head` → `check` → `downgrade -1` → `upgrade head` → `check` | Passed; both checks reported no metadata drift. |
| Frontend `npm test -- --run` | 17 passed across 7 files. |
| Frontend `npm run build` | Passed. |
| Frontend bundle secret scan | Passed; Gemini key is absent while the Supabase publishable key is present for browser auth. |
| Browser `npm run test:e2e` | 2 passed (unconfigured-auth state and phone-sized setup layout). |
| Frontend `npm audit --audit-level=moderate` | 0 vulnerabilities. |
| Final diff whitespace/security review | `git diff --check` passed; credentials are in ignored local env files and are absent from tracked changes. |

Backend tests use SQLite and injected auth/provider adapters where applicable. Live database readiness and a minimal Gemini generation were also checked. Authenticated account flows, live GitHub use and staging behavior remain pending.

## Pending external acceptance

- Verify Supabase signup/email confirmation/login/token lifecycle and redirect settings with a test account.
- Verify the Gemini assistant against a real project context and task proposal.
- Verify GitHub App consent, read-only repository operations, live webhook delivery and revocation.
- Deploy staging first, perform authenticated smoke tests, then schedule production release.

## Operational and product limits

- Notifications remain in-app; deadline/milestone reminders are generated when the feed is read. No email provider or backend scheduler is configured.
- Analytics cannot reconstruct events from before DevSphere recorded them.
- AI throttling is process-local, not global across backend workers.
- Webhook delivery records currently have no scheduled retention job.
- GitHub event handling does not sync all repositories or mutate GitHub.
- Authenticated full browser workflows remain untested because no test account has been used.

See [API reference](API_REFERENCE.md), [Security audit](SECURITY_AUDIT.md), [Setup](SETUP.md), [Deployment](DEPLOYMENT.md), [Known issues](KNOWN_ISSUES.md) and [Scope gaps](SCOPE_GAPS.md).
