# Deployment guide

DevSphere's production frontend and API run as separate Vercel projects. Supabase Auth and PostgreSQL provide identity and storage. `render.yaml` remains an alternate backend deployment manifest.

## Topology

- Deploy `frontend/` as the `devsphere` Vercel project. Build with `npm run build`; Vercel rewrites app routes to `index.html` and sets browser security headers in `frontend/vercel.json`.
- Deploy `backend/` as the separate `devsphere-api` Vercel FastAPI project. `backend/pyproject.toml` points Vercel at `app.main:app`; `/health/live` and `/health/ready` are its health checks.
- Use a managed PostgreSQL database with TLS. Supabase Auth provides identity; the database is an application data store and should have independent backups.
- Keep GitHub and Gemini credentials in the backend hosting provider's secret store only.

## Required production settings

Configure real values in the hosting environment. Do not place secret values in the repository or frontend build variables.

| Variable | Production requirement |
| --- | --- |
| `APP_ENV` | `production`. |
| `DATABASE_URL` | Real PostgreSQL `postgresql+psycopg` URL with `sslmode=require`, `verify-ca` or `verify-full`. Prefer certificate verification where the host supports it. |
| `SUPABASE_URL` | HTTPS Supabase project URL. |
| `CORS_ORIGINS` | Exact HTTPS frontend origin(s), comma-separated; no `*`, path, query or fragment. |
| `FRONTEND_APP_URL` | Deployed HTTPS frontend origin with no path. |
| `VITE_API_BASE_URL` | Public API URL ending in `/api/v1`. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Public Supabase client settings; configure only in the Vercel frontend. |

Optional provider configuration:

- GitHub OAuth requires `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, HTTPS `GITHUB_APP_CALLBACK_URL`, and a generated `GITHUB_TOKEN_ENCRYPTION_KEY`. Use read-only GitHub App permissions.
- Webhooks require `GITHUB_WEBHOOK_SECRET` with at least 32 random characters in production, set in both the backend secret store and the GitHub App webhook settings.
- Gemini requires `GEMINI_API_KEY`; `GEMINI_MODEL` is configurable and defaults to `gemini-2.5-flash`, which passed a local minimal generation check on 2026-12-08.

The app service fails startup for missing/invalid required production settings and includes the exact environment-variable names in the error. Optional integrations remain disabled if their secrets are absent.

## Release procedure

1. Review the commit and deployment diff; use a staging database with production-like TLS settings.
2. Back up PostgreSQL and verify that the backup can be restored under the organization's process.
3. Run `alembic upgrade head` from the backend release image/environment before directing traffic.
4. Configure production API variables in the `devsphere-api` project. Store `DATABASE_URL` as a sensitive variable, set `SUPABASE_URL`, and set `CORS_ORIGINS` and `FRONTEND_APP_URL` to the exact frontend origin.
5. Deploy the API and confirm `/health/live` and `/health/ready`; readiness verifies a database query and reports optional integration configuration.
6. Set `VITE_API_BASE_URL` to the API origin ending in `/api/v1` and set the public Supabase variables in the `devsphere` frontend project. Add the frontend login and recovery URLs to Supabase Auth's allowed redirect URLs.
7. Deploy the frontend and perform authenticated smoke tests. With provider credentials, also verify GitHub OAuth/read-only sync/webhook signatures and Gemini generation.
8. Monitor logs and error rates. Application logs intentionally avoid request contents and credentials.

## Rollback and operations

- Roll back the application image/build to the last known-good release if the health check or smoke tests fail.
- Keep migrations backward-compatible with the deployed application when possible. Restore the database backup if a failed schema change or data corruption requires database rollback; validate the restoration procedure before an incident.
- Do not run a downgrade against production without reviewing that specific revision's data effects. The current milestone migration adds integrity constraints and webhook delivery records; downgrade removes those webhook records.
- Rotate provider secrets through the provider and hosting consoles. Rotating `GITHUB_TOKEN_ENCRYPTION_KEY` requires a planned re-encryption of existing tokens before replacing the old key; otherwise users must reconnect.
- Configure database backup retention, connection limits, TLS certificate maintenance, and hosting alerting according to the selected providers. No backup or monitoring provider is provisioned by this repository.

## Current deployment status

- Frontend: `https://devsphere-delta-roan.vercel.app`.
- API: `https://devsphere-api-sage.vercel.app`.
- The API's `/health/live` and `/health/ready` endpoints verify that the database is connected, Supabase authentication is configured, and Gemini is configured.
- The frontend uses the API URL above. Supabase Auth redirect allow-list entries should include `https://devsphere-delta-roan.vercel.app/login` before enabling email confirmation or recovery links.
- GitHub integration remains disabled until its provider credentials are configured in the API project's environment.
