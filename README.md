# DevSphere

DevSphere is a developer command center for privately managing projects, tasks, activity, profile preferences, and optional integrations.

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

## Project documents

- [Project specification](docs/PROJECT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Progress](docs/PROGRESS.md)
- [Scope gaps](docs/SCOPE_GAPS.md)

## Configuration

See the root, `backend/.env.example`, and `frontend/.env.example` templates. Required database configuration prevents backend startup. Missing Supabase configuration disables authentication-dependent operations with setup guidance; missing GitHub configuration leaves that optional integration disconnected. No credentials are committed.

## Deployment

- Vercel: use `frontend` as the project root and `npm run build` as the build command. Set `VITE_API_BASE_URL` to the deployed API’s `/api/v1` URL, plus the Supabase URL and public anon key. Add the Vercel origin to backend `CORS_ORIGINS` and Supabase Auth redirect URLs.
- Render: `render.yaml` describes the Python web service. Supply a real PostgreSQL `DATABASE_URL`, `SUPABASE_URL`, and allowed frontend `CORS_ORIGINS` in Render’s environment settings. The manifest does not create or migrate a database automatically; run Alembic with the configured database before serving traffic.

Never set a Supabase service-role key or GitHub private key in Vercel frontend variables.
