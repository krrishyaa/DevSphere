# DevSphere Architecture

## System boundaries

```text
React/Vite browser app
  ├─ Supabase Auth client (public URL + anon key only)
  └─ typed API client + TanStack Query
       └─ FastAPI routers → services → repositories → SQLAlchemy → PostgreSQL
                                      ├─ Supabase JWT/JWKS verifier
                                      ├─ GitHub App adapter + encrypted user tokens
                                      └─ Gemini provider adapter (optional)
```

The frontend never receives database credentials, Supabase service-role keys, GitHub app secrets, or GitHub installation tokens. The backend verifies user access tokens and scopes every query by the verified subject. Supabase Auth is the identity provider; the app database stores a matching profile ID and application-owned data.

## Repository layout

- `frontend/src/app`: router, providers, auth state, shared shell and components.
- `frontend/src/features`: dashboard, projects, tasks, activity, analytics, search, assistant, settings, integrations.
- `frontend/src/lib`: API client, schemas, formatting, Supabase client.
- `backend/app/api`: routers and dependency injection.
- `backend/app/core`: settings, logging, auth and exception handling.
- `backend/app/db`: SQLAlchemy base, session and migrations.
- `backend/app/models`, `schemas`, `repositories`, `services`, `integrations`: persistence and domain boundaries.
- `backend/tests`: isolated API/unit tests using SQLite and injected auth identity.

## Configuration and startup

`backend/.env` and `frontend/.env.local` are private and ignored. Separate `.env.example` templates identify backend and frontend variables. PostgreSQL `DATABASE_URL` is required for the production/local service; SQLAlchemy tests inject a temporary SQLite URL. Supabase URL and anon key configure browser authentication; missing values disable sign-in with an exact setup message. Backend JWT verification is unavailable without `SUPABASE_URL` and returns 503 only for protected endpoints; liveness remains available. GitHub App and Gemini credentials are optional and each disables only its own integration when absent. No secret values are logged.

## Data and transactions

SQLAlchemy 2 models use UUID primary keys, UTC timestamps, foreign keys, and indexes. Alembic owns schema evolution. A repository handles scoped reads and writes, while services enforce transitions and create corresponding activity rows in the same database transaction. User-owned entities return 404 when they do not exist or belong to another subject. Milestone 2 adds encrypted GitHub credentials, imported repositories and project links, OAuth state, notifications/preferences, recent access, and persisted assistant conversations/messages.

PostgreSQL is the supported application database. SQLite is supported only as a test adapter; its limitations are not treated as production behavior. Supabase-managed Auth users are external; profile/application tables are created by Alembic. The initial migration enables `auth.uid()`-scoped row-level policies when run in a Supabase database. The backend also scopes every query to the verified subject; deployments using a database role that bypasses RLS still retain the API ownership checks.

## Frontend behavior

React Router handles page navigation. TanStack Query owns server state and cache invalidation. React Hook Form and Zod validate forms. A single API client attaches the current access token and normalizes errors. Auth-required routes redirect to login; unconfigured auth shows setup instructions, never a fabricated session. Theme choice is stored in user preferences when signed in and falls back to browser storage before authentication.

## Optional integrations

`GitHubClient` and `AIProvider` are replaceable interfaces. GitHub uses the GitHub App user OAuth flow, stores only Fernet-encrypted access/refresh tokens in the backend database, refreshes expiring tokens, paginates repository results, and uses ETags plus a short repository-details cache. The REST adapter is enabled only when all GitHub configuration is valid and a user completes OAuth. Its fake adapter is injected only by tests. Gemini is called from the backend; API keys never enter frontend bundles. Missing provider configuration returns a disabled status and setup instructions.

Assistant context is limited to an owned project, its tasks, and (for weekly insights) its recent owned activity. Project, task, activity and conversation fields are treated as untrusted prompt data. The model has no database tools. Task suggestions are validated proposals and persist only after a separate authenticated task-create request. AI requests use a six-per-user-per-minute in-memory limiter per backend process.

Search uses PostgreSQL full-text query functions for production and SQLite `ILIKE` in tests, with owner-scoped bounded result groups. Analytics counts come from current database records and completion/activity events; historical periods are not reconstructed before activity tracking. Notification deadline reminders are deduplicated when the notification feed is read; there is no scheduler or email sender. Recent access is recorded on owned project/task detail reads.

## Security and operations

- Pydantic validates request payloads; URL fields allow only HTTP(S).
- CORS origins are explicitly configured.
- JWTs are checked against issuer, JWKS signature, audience and expiry.
- Ownership is derived only from verified JWT claims.
- Structured logging omits authorization headers, payload secrets and environment values.
- GitHub OAuth state is random, hashed in storage, expires after ten minutes, and is consumed before exchanging the code. Provider errors avoid response-body and credential leakage.
- AI content is identified in the UI and never applies database mutations directly. The in-memory AI request limiter is suitable for a single backend process; multi-worker deployments need a shared limiter before relying on the limit as a global control.
- Health endpoints distinguish process liveness from database/configuration readiness.
- API docs are available from FastAPI at `/docs` in local development.
