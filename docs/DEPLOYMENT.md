# Deployment guide

This repository contains deployment configuration, but no production environment was available or deployed during this milestone. Use an operator-controlled staging environment first.

## Topology

- Deploy `frontend/` as a Vercel static SPA. Build with `npm run build`; Vercel rewrites app routes to `index.html` and sets browser security headers in `frontend/vercel.json`.
- Deploy `backend/` as the Render Python web service described in `render.yaml`. It exposes `/health/ready` as the readiness check.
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
2. Configure environment variables and Supabase allowed redirect URLs for the exact deployed frontend origin.
3. Back up PostgreSQL and verify that the backup can be restored under the organization's process.
4. Run `alembic upgrade head` from the backend release image/environment before directing traffic. `render.yaml` does not automatically migrate the database.
5. Deploy the backend and confirm `/health/live` and `/health/ready`; the ready endpoint verifies a database query and reports optional integration configuration.
6. Deploy the Vercel frontend with its public `VITE_*` settings. Add its exact origin to backend `CORS_ORIGINS` and Supabase Auth redirect allow-list.
7. Perform authenticated smoke tests in staging. With real provider credentials, verify GitHub OAuth/read-only sync/webhook signature and Gemini generation. Do not treat offline mocks as external acceptance.
8. Monitor logs and error rates. Application logs intentionally avoid request contents and credentials.

## Rollback and operations

- Roll back the application image/build to the last known-good release if the health check or smoke tests fail.
- Keep migrations backward-compatible with the deployed application when possible. Restore the database backup if a failed schema change or data corruption requires database rollback; validate the restoration procedure before an incident.
- Do not run a downgrade against production without reviewing that specific revision's data effects. The current milestone migration adds integrity constraints and webhook delivery records; downgrade removes those webhook records.
- Rotate provider secrets through the provider and hosting consoles. Rotating `GITHUB_TOKEN_ENCRYPTION_KEY` requires a planned re-encryption of existing tokens before replacing the old key; otherwise users must reconnect.
- Configure database backup retention, connection limits, TLS certificate maintenance, and hosting alerting according to the selected providers. No backup or monitoring provider is provisioned by this repository.

## Current deployment status

Deployment manifests and operator instructions exist. No real database, Supabase project, provider credentials, hosting project or production deployment was available for verification. Live deployment remains pending owner infrastructure and configuration.
