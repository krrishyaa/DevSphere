# DevSphere Architecture

## System boundaries

```text
React/Vite browser app
  ├─ Supabase Auth client (public URL + anon key only)
  └─ typed API client + TanStack Query
       └─ FastAPI routers → services → repositories → SQLAlchemy → PostgreSQL
                                      ├─ Supabase JWT/JWKS verifier
                                      └─ GitHub adapter (disabled or explicit mock)
```

The frontend never receives database credentials, Supabase service-role keys, GitHub app secrets, or GitHub installation tokens. The backend verifies user access tokens and scopes every query by the verified subject. Supabase Auth is the identity provider; the app database stores a matching profile ID and application-owned data.

## Repository layout

- `frontend/src/app`: router, providers, auth state, shared shell and components.
- `frontend/src/features`: dashboard, projects, tasks, activity, settings, integrations.
- `frontend/src/lib`: API client, schemas, formatting, Supabase client.
- `backend/app/api`: routers and dependency injection.
- `backend/app/core`: settings, logging, auth and exception handling.
- `backend/app/db`: SQLAlchemy base, session and migrations.
- `backend/app/models`, `schemas`, `repositories`, `services`, `integrations`: persistence and domain boundaries.
- `backend/tests`: isolated API/unit tests using SQLite and injected auth identity.

## Configuration and startup

`backend/.env` and `frontend/.env.local` are private and ignored. Separate `.env.example` templates identify backend and frontend variables. PostgreSQL `DATABASE_URL` is required for the production/local service; SQLAlchemy tests inject a temporary SQLite URL. Supabase URL and anon key configure browser authentication; missing values disable sign-in with an exact setup message. Backend JWT verification is unavailable without `SUPABASE_URL` and returns 503 only for protected endpoints; liveness remains available. GitHub credentials are optional and only disable GitHub integration. No secret values are logged.

## Data and transactions

SQLAlchemy 2 models use UUID primary keys, UTC timestamps, foreign keys, and indexes. Alembic owns schema evolution. A repository handles scoped reads and writes, while services enforce transitions and create corresponding activity rows in the same database transaction. User-owned entities return 404 when they do not exist or belong to another subject.

PostgreSQL is the supported application database. SQLite is supported only as a test adapter; its limitations are not treated as production behavior. Supabase-managed Auth users are external; profile/application tables are created by Alembic. The initial migration enables `auth.uid()`-scoped row-level policies when run in a Supabase database. The backend also scopes every query to the verified subject; deployments using a database role that bypasses RLS still retain the API ownership checks.

## Frontend behavior

React Router handles page navigation. TanStack Query owns server state and cache invalidation. React Hook Form and Zod validate forms. A single API client attaches the current access token and normalizes errors. Auth-required routes redirect to login; unconfigured auth shows setup instructions, never a fabricated session. Theme choice is stored in user preferences when signed in and falls back to browser storage before authentication.

## Optional integrations

`GitHubClient` is a replaceable interface. The production adapter is unavailable until GitHub App configuration and installation authorization are supplied. A named fake adapter is only selected explicitly in tests/development. OAuth and token encryption are not considered connected until a real callback and secure key-management configuration exist; therefore no token is persisted by the initial disconnected foundation.

## Security and operations

- Pydantic validates request payloads; URL fields allow only HTTP(S).
- CORS origins are explicitly configured.
- JWTs are checked against issuer, JWKS signature, audience and expiry.
- Ownership is derived only from verified JWT claims.
- Structured logging omits authorization headers, payload secrets and environment values.
- Health endpoints distinguish process liveness from database/configuration readiness.
- API docs are available from FastAPI at `/docs` in local development.
