# DevSphere architecture

## Runtime boundaries

```text
React + TypeScript + Vite browser app
  ├─ Supabase Auth client (public project URL + publishable key)
  └─ Typed API client / TanStack Query
       └─ FastAPI routers
            └─ Domain services
                 ├─ Repositories → SQLAlchemy → PostgreSQL
                 ├─ Supabase JWKS/JWT verifier
                 ├─ GitHub App REST client (optional, read-only)
                 ├─ Signed GitHub webhook handler (optional, inbound only)
                 └─ Gemini provider adapter (optional)
```

The browser does not receive database credentials, Supabase service-role keys, GitHub secrets/tokens or Gemini keys. FastAPI derives the owner from a verified Supabase JWT. GitHub webhooks are the one public provider ingress route and are authenticated with HMAC-SHA256 before parsing/processing.

## Code organization

- `frontend/src/app`: routes, auth state, providers, shell and shared UI.
- `frontend/src/features`: dashboard, projects, project detail, tasks, activity, analytics, search, reports, notifications, assistant, settings and integrations.
- `frontend/src/lib`: typed API/download client, Zod schemas, formatting and Supabase client.
- `backend/app/api`: HTTP routers, dependency overrides and request validation.
- `backend/app/core`: settings, JWT auth and safe logging.
- `backend/app/db`: SQLAlchemy base/session and Alembic environment.
- `backend/app/models`: persisted profile, workspace, integration, assistant and notification entities.
- `backend/app/schemas`: Pydantic request/response contracts.
- `backend/app/repositories`: owner-scoped query and persistence operations.
- `backend/app/services`: domain workflows and transaction boundaries.
- `backend/app/integrations`: replaceable GitHub and AI client/provider interfaces plus mock adapters for tests.
- `backend/tests`: isolated API/service tests with SQLite and injected test identity/providers.

## Request and transaction flow

FastAPI validates input at the route boundary. Protected routes resolve the JWT to a `UserIdentity`, then services pass that identity to owner-filtered repositories. Mutations record corresponding activity/notifications in the same SQLAlchemy transaction and commit only after the full operation is prepared. Cross-owner IDs are treated as not found. External service adapters are injected with FastAPI dependencies, making their error handling independently testable.

The public GitHub webhook endpoint validates byte length and HMAC before JSON schema validation. A unique delivery ID and payload hash establish idempotency. A valid selected event may invalidate repository detail cache and record only safe, bounded metadata on linked projects. It does not initiate an outbound GitHub mutation. Export routes generate owner-scoped, bounded responses and mark downloads `no-store`.

## Data model and migrations

Application tables use UUID identifiers and UTC timestamps. Supabase Auth is the identity source; `profiles.id` matches the verified JWT subject. SQLAlchemy models are registered in `backend/app/models`, and Alembic revisions define all schema changes.

Key relationships include:

- A profile owns projects, tasks, activity, notifications, settings, recent access, integrations and assistant conversations.
- A task optionally belongs to an owned project.
- A GitHub integration owns synchronized repositories; an owned project can link to an owned repository.
- An assistant conversation has one project context and owner; messages must match the conversation owner.
- `github_webhook_deliveries` stores delivery ID, payload digest and limited event metadata for idempotency; it does not store raw webhook bodies.

Milestone migration `4dc9a6e1f203` strengthens same-owner foreign keys for repository/integration and project/repository associations, assistant conversation/message ownership, and creates the delivery table. PostgreSQL is the supported application database. SQLite is used for isolated tests and migration verification; it is not evidence of PostgreSQL production behavior. Initial migrations enable RLS on user-owned tables when using Supabase PostgreSQL; application-level owner predicates remain mandatory regardless of the DB role.

## Authentication and configuration

Supabase email auth runs in the browser with public client settings. FastAPI validates token signature using cached JWKS, issuer, audience, expiry and subject. `DATABASE_URL` is required for service startup. In production, PostgreSQL TLS, Supabase HTTPS, exact HTTPS CORS origins and a deployed HTTPS `FRONTEND_APP_URL` are required. Invalid/missing required configuration reports environment-variable names. GitHub, GitHub webhooks and Gemini are independently optional and display disabled/unconfigured status when absent.

## Frontend behavior

React Router provides the application pages and protected routes. TanStack Query owns server state and mutations; query cache invalidation follows successful API actions. React Hook Form and Zod validate user forms. The typed API client adds the current Supabase access token and gives consistent errors; the download client handles authenticated CSV/JSON/Markdown attachments and download metadata. Unconfigured auth shows setup guidance rather than a fake session. Shared layout and design tokens provide responsive and keyboard-accessible navigation.

## AI boundaries

The `AIProvider` interface supports the configured Gemini adapter, an unconfigured adapter and test-only mock adapter. Project Q&A context contains one owned project, up to ten tasks, up to ten recent activity entries and at most six prior messages. Reference data and conversation transcripts are marked untrusted; unrelated projects are never included. Insight/suggestion endpoints use their own bounded factual project inputs. Output length is capped, one retry is allowed only for transient 5xx responses, timeouts/provider errors are normalized, and requests are rate-limited per user per process.

The model has no database tools. Structured task suggestions are parsed and validated, shown as generated proposals, and persisted only after a separate authenticated user action. Gemini API keys are loaded only in backend configuration. The adapter currently uses the supported GenerateContent REST endpoint; a future migration to Google's newer Interactions API may be appropriate as that API evolves.

## GitHub boundaries

`GitHubClient` separates production REST calls from a test mock. User OAuth uses a random one-use ten-minute state stored as a hash. Provider tokens are Fernet-encrypted before database storage. Repository sync and detail views are read-only, paginated, use conditional requests/cache, and handle rate limits/timeouts. Signed webhook support is separately configured; selected events only invalidate cached repository data/record project activity, and installation revocation clears stored token ciphertext. No push, branch modification, issue/PR mutation or merge operation exists.

## Search, analytics and notifications

Search uses PostgreSQL full-text functions in production and SQLite-compatible behavior in tests, always with owner constraints and bounded result categories. Analytics derive counts from current project/task records and recorded events; no synthetic scores or historical backfill are generated. Notification history is owner-scoped and deduplicated. Deadline/milestone reminders are evaluated when the user reads the feed; no background scheduler or email sender is deployed. Recently accessed records are recorded from owned detail reads.

## Security and operations

- Pydantic schemas validate HTTP payloads; CORS origins cannot be wildcarded.
- API and frontend deployment policies set MIME sniffing, frame, referrer, permissions, CSP and HTTPS headers.
- Secrets do not enter frontend bundles or normal logs. Unexpected server errors return a generic response.
- GitHub webhooks enforce a 1 MB raw body bound, HMAC-SHA256 constant-time validation, payload schema checks and idempotency constraints.
- Export routes enforce ownership and page caps, escape CSV formulas and disable caching.
- Health liveness is independent of dependencies; readiness checks the database and reports current optional integration configuration.
- AI rate limits are process-local. Shared state is needed for global enforcement across workers.

See [Security audit](SECURITY_AUDIT.md), [API reference](API_REFERENCE.md), [Setup](SETUP.md) and [Deployment](DEPLOYMENT.md) for operational detail.
