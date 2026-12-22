# Local setup

## Requirements

- Node.js 20.19+ or 22.12+
- Python 3.12+
- PostgreSQL 15+
- A Supabase project for browser sign-in and API token verification

## Configure the backend

For a Windows project-local PostgreSQL instance, run `.\scripts\start-local-postgres.ps1 -PasswordFile "$HOME\Desktop\pass.txt"` from the repository root. It creates `DevSphere` on port 5433 and updates `backend/.env`. See the README for options. Supabase is still used for sign-in.

Keep the file created by the script, or copy `backend/.env.example` to `backend/.env` if using another PostgreSQL server. Set `DATABASE_URL` and your Supabase project URL. Do not commit the local file.

| Variable | Required? | Purpose |
| --- | --- | --- |
| `APP_ENV` | No; defaults to development | Use `production` to turn on strict HTTPS/TLS/origin checks and production response policy. |
| `APP_NAME`, `API_V1_PREFIX`, `LOG_LEVEL` | No | Service display name, API prefix and log level. |
| `DATABASE_URL` | Yes | PostgreSQL connection string using `postgresql+psycopg`; production requires `sslmode=require`, `verify-ca` or `verify-full`. |
| `SUPABASE_URL` | Required for authentication; required at production startup | Supabase project URL used to validate JWTs. It must use HTTPS in production. |
| `CORS_ORIGINS` | Yes for browser access | Comma-separated explicit origins, without paths. Production origins must use HTTPS. Wildcards are rejected. |
| `FRONTEND_APP_URL` | No locally; required as a deployed HTTPS origin in production | Frontend origin used in OAuth redirects and production config validation. |
| `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_CALLBACK_URL`, `GITHUB_TOKEN_ENCRYPTION_KEY` | Optional, all four needed for GitHub OAuth | GitHub App OAuth plus Fernet encryption for stored tokens. Set the encryption key before connecting a user. |
| `GITHUB_WEBHOOK_SECRET` | Optional | Enables signed GitHub webhook receipt. In production use at least 32 random characters and configure the same value in the GitHub App webhook settings. |
| `GEMINI_API_KEY` | Optional | Enables assistant generation through the backend only. |
| `GEMINI_MODEL` | Optional | Gemini model identifier. Defaults to `gemini-2.5-flash`, verified with a minimal live generation request through the DevSphere adapter on 2026-12-08. |

Missing or invalid required backend configuration prevents startup and reports the affected environment variable. Missing optional integration values disable that adapter and are shown in readiness/integration status.

## Configure the frontend

Copy `frontend/.env.example` to `frontend/.env.local`:

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | API base URL including `/api/v1`. |
| `VITE_SUPABASE_URL` | Public Supabase project URL for sign-in. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public Supabase publishable key. Never put a secret/service-role key here. The legacy `VITE_SUPABASE_ANON_KEY` name is still accepted. |

Allow `http://localhost:5173/login` in Supabase Auth redirect settings. Use the same Supabase URL in the frontend and backend. Never set a secret/service-role key, database URL, Gemini key, GitHub app secret, webhook secret or Fernet key in `VITE_*` variables.

### Supabase PostgreSQL connection

In the Supabase Dashboard, open the project and choose **Connect**. Copy the **Session pooler** connection string for local development, then replace `[YOUR-DATABASE-PASSWORD]` with the database password. Add `?sslmode=require` if the copied string has no query string, or `&sslmode=require` if it already has one. Put the complete value in `backend/.env` as `DATABASE_URL=...`; do not paste the password into chat or commit this file. Keep the copied host, port and username exactly as supplied. If you do not know the database password, use **Reset database password** in the Connect dialog and store the new password securely.

## Start the application

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Development OpenAPI docs are at `http://localhost:8000/docs`. `/health/live` checks process liveness; `/health/ready` opens the configured database and reports auth/GitHub/webhook/Gemini configuration status.

An optional PostgreSQL integration test uses `TEST_POSTGRES_URL` and rolls back its test records. Run `python -m pytest tests/test_postgres_integration.py` from `backend/` after applying migrations to the selected database.

## Optional GitHub App

Create a GitHub App with read-only repository metadata, contents, pull request and issues permissions. Set the callback URL to `http://localhost:8000/api/v1/integrations/github/callback` for local use, and set the same callback in `GITHUB_APP_CALLBACK_URL`. Generate the encryption key using the cryptography package:

```powershell
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

For webhooks, set `GITHUB_WEBHOOK_SECRET` in the backend and configure the same secret in the GitHub App. Subscribe only to the events needed by the app: push, issues, pull requests, repository, and installation. The public endpoint is `/api/v1/integrations/github/webhook`. GitHub signatures are checked before parsing/processing; body size is capped at 1 MB. Events can invalidate cached repository details, record safe activity for linked projects and reflect installation revocation. They do not write to GitHub or automatically synchronize all repositories.

## Optional Gemini

Set `GEMINI_API_KEY` in the backend environment. The key is sent only from the API to Google's Gemini API. The assistant bounds project/task/activity context, conversation history, output tokens and request rate, validates proposed tasks, and does not apply a proposal itself. Requests use low thinking, a 75-second timeout and one retry for transient server errors. A minimal live generation was verified with `gemini-2.5-flash` on 2026-12-08. `GEMINI_MODEL` can be changed without a code edit.

## Test commands

```powershell
# From backend/
python -m pytest -q
python -m ruff check app tests alembic

# From frontend/
npm test -- --run
npm run build
npx playwright install chromium
npm run test:e2e
npm audit --audit-level=moderate
```

Backend tests inject SQLite and mocked auth/providers. PostgreSQL-specific behavior and real external accounts must be checked separately before production use.
