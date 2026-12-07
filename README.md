# DevSphere

DevSphere is a developer command center for privately managing projects, tasks, activity, analytics, notifications, and optional developer integrations.

## Stack

- React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod
- FastAPI, Pydantic, SQLAlchemy, Alembic
- PostgreSQL for the application; Supabase Auth for identity
- Pytest, Vitest, React Testing Library, Playwright

## Local setup

Requirements: Node.js 20.19+ or 22.12+, Python 3.12+, and PostgreSQL 15+.

1. Copy `backend/.env.example` to `backend/.env`, set a real `DATABASE_URL`, and set `SUPABASE_URL`.
2. Copy `frontend/.env.example` to `frontend/.env.local`, set the matching Supabase URL and public anon key. Do not put service-role keys in the frontend. In Supabase Auth settings, enable email confirmations and add `http://localhost:5173/login` to the allowed redirect URLs.
3. Start backend and frontend:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`; API docs are at `http://localhost:8000/docs`.

## Tests

```powershell
cd backend
python -m pytest
cd ..\frontend
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Backend tests use an isolated SQLite test database. PostgreSQL remains the supported application database. Supabase sign-in and GitHub repository access require real provider configuration; missing configuration is surfaced in the UI and health details.

## Optional integrations

Core project and task work does not require GitHub or Gemini configuration. Unconfigured providers remain explicitly disabled.

### GitHub App

Create a GitHub App with read-only repository metadata, contents, pull request, and issues permissions. Set `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, and `GITHUB_APP_CALLBACK_URL` in `backend/.env`. The callback must exactly match `http://localhost:8000/api/v1/integrations/github/callback` for local development. Generate a dedicated encryption key and set `GITHUB_TOKEN_ENCRYPTION_KEY`:

```powershell
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Install the App on the account and repositories you want to access. GitHub tokens stay encrypted in the backend database and are never sent to the browser. The workspace supports manual sync and read-only browsing; webhooks and write operations are not implemented.

### Gemini

Set `GEMINI_API_KEY` in `backend/.env` to enable the project assistant and weekly project insights. `GEMINI_MODEL` defaults to `gemini-2.5-flash`. The key is sent only from the backend to Google. AI responses and task suggestions are labeled as generated; suggested tasks are not saved until the user selects and adds them.

Notifications are in-app only. Deadline and milestone reminders are generated when the notification feed is read; no email is sent and no background scheduler is required.

## Project documents

- [Project specification](docs/PROJECT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Progress](docs/PROGRESS.md)
- [Scope gaps](docs/SCOPE_GAPS.md)

## Configuration

See the root, `backend/.env.example`, and `frontend/.env.example` templates. `DATABASE_URL` is required for backend startup. Supabase configuration is required for browser sign-in and JWT-verified API use. Missing GitHub or Gemini values disable only their respective integrations and the UI shows exact setup instructions. No credentials are committed.

## Deployment

- Vercel: use `frontend` as the project root and `npm run build` as the build command. Set `VITE_API_BASE_URL` to the deployed API’s `/api/v1` URL, plus the Supabase URL and public anon key. Add the Vercel origin to backend `CORS_ORIGINS` and Supabase Auth redirect URLs.
- Render: `render.yaml` describes the Python web service. Supply a real PostgreSQL `DATABASE_URL`, `SUPABASE_URL`, and allowed frontend `CORS_ORIGINS` in Render’s environment settings. The manifest does not create or migrate a database automatically; run Alembic with the configured database before serving traffic.

Never set a Supabase service-role key or GitHub private key in Vercel frontend variables.
