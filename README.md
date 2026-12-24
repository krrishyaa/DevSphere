# DevSphere

**Private Developer Command Center**

[Live demo](https://devsphere-delta-roan.vercel.app/)

DevSphere is a private developer command center for an individual developer. It brings projects, tasks, recorded activity, analytics, notifications and optional developer integrations into one owner-scoped workspace. It does not invent sample activity or productivity scores.

## Features

- Supabase email authentication and protected API access.
- Project and task management, search, filters, archive/restore and activity timelines.
- Dashboard and analytics based on saved records and recorded events.
- A focus queue surfaces overdue and due-today tasks, then ranks remaining work by priority. Completed tasks and work in archived projects are excluded.
- Optional GitHub App connection for read-only repository, branch, commit, pull-request and issue information. Signed webhooks can invalidate cached data and record bounded repository events for linked projects.
- Optional Gemini assistant for project questions, validated task proposals and weekly insights. AI proposals never mutate records until the user explicitly confirms a separate action.
- Owner-scoped project, task, activity and analytics exports plus factual progress reports.
- Persistent in-app notifications, theme and notification preferences.

Collaboration and team workspaces are intentionally outside the individual product scope. Notifications are in-app only; no mail provider or scheduler is configured.

## Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form and Zod.
- Backend: Python 3.12+, FastAPI, Pydantic and SQLAlchemy 2.
- Data and identity: PostgreSQL, Alembic and Supabase Auth.
- Quality: Pytest, Ruff, Vitest, React Testing Library and Playwright.

## Architecture

The browser uses Supabase Auth with public URL/anon-key settings and a typed API client. FastAPI verifies Supabase access tokens and derives ownership from the verified subject. API routes delegate to services and repositories, which use SQLAlchemy and PostgreSQL. GitHub and Gemini are optional, replaceable backend adapters. Provider secrets and GitHub tokens remain server-side; installation tokens are encrypted before persistence. See [architecture](docs/ARCHITECTURE.md).

## Local setup

Requirements: Node.js 20.19+ or 22.12+, Python 3.12+, and PostgreSQL 15+.

For a project-local PostgreSQL instance on Windows, run the following from the repository root. The script initializes a local cluster if needed, starts it on port 5433, creates the `DevSphere` database if absent, and updates `backend/.env`. Supply the path to a file containing the PostgreSQL password. The cluster and local environment file are excluded from Git.

```powershell
.\scripts\start-local-postgres.ps1 -PasswordFile "$HOME\Desktop\pass.txt"
```

Use `-PostgresBin` to select a different PostgreSQL installation and `-Port` to change the port. To stop the local instance, run `pg_ctl -D backend/.postgres-data -w stop` using the same PostgreSQL installation. If you already run a PostgreSQL server, configure `DATABASE_URL` for that server instead.

Supabase remains the identity provider. The local PostgreSQL database stores application data and does not replace Supabase sign-in.

1. If you used the PostgreSQL script, keep the generated `backend/.env` and set `SUPABASE_URL`. Otherwise copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `SUPABASE_URL`.
2. Copy `frontend/.env.example` to `frontend/.env.local`; set the matching Supabase URL and public publishable key. Never place a secret/service-role key in frontend variables.
3. In Supabase Auth settings, enable email confirmations and allow `http://localhost:5173/login` as a redirect URL.
4. Install, migrate and start the backend:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload
```

5. In another terminal, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API docs are at `http://localhost:8000/docs` in development. The backend requires `DATABASE_URL`; missing Supabase configuration disables protected sign-in/API use with setup guidance. Missing GitHub or Gemini configuration disables only that integration.

Full variable descriptions and setup steps are in [Setup](docs/SETUP.md). The root and backend env templates are placeholders; `frontend/.env.example` contains public client settings only.

## Optional integrations

GitHub OAuth and webhook configuration is documented in [Setup](docs/SETUP.md). The GitHub integration is read-only; webhook events do not trigger repository writes or automatic sync. Generate a Fernet key for token encryption with:

```powershell
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Set `GEMINI_API_KEY` only in the backend environment to enable the assistant. `GEMINI_MODEL` is configurable and defaults to `gemini-2.5-flash`, which passed a live minimal generation check through the DevSphere adapter on 2026-12-08. Gemini access is disabled when no API key is configured. Recheck provider model support before production changes.

## Development and verification

```powershell
# Backend (from backend/)
python -m pytest -q
python -m ruff check app tests alembic

# Frontend (from frontend/)
npm test -- --run
npm run build
npx playwright install chromium
npm run test:e2e
npm audit --audit-level=moderate
```

Offline tests use isolated SQLite and mocked provider adapters. They do not substitute for PostgreSQL, Supabase, GitHub or Gemini live acceptance. See the [final QA report](docs/FINAL_QA_REPORT.md) and [known issues](docs/KNOWN_ISSUES.md) for the exact boundary.

## Deployment

The repository includes a Render backend manifest and Vercel SPA rewrites/security headers. Configure HTTPS origins, PostgreSQL TLS and Supabase Auth settings, back up the database, and run Alembic as a separate operator step before serving traffic. Deployment is documented in [Deployment](docs/DEPLOYMENT.md); no production deployment has been performed from this workspace.

## Project documentation

- [Project specification](docs/PROJECT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Interview walkthrough](docs/INTERVIEW_GUIDE.md)
- [API reference](docs/API_REFERENCE.md)
- [Local setup](docs/SETUP.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Security audit](docs/SECURITY_AUDIT.md)
- [Final QA report](docs/FINAL_QA_REPORT.md)
- [Progress](docs/PROGRESS.md)
- [Known issues](docs/KNOWN_ISSUES.md)
- [Scope gaps](docs/SCOPE_GAPS.md)

No product screenshots are checked into the repository yet.
