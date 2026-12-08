# API reference

The backend is a FastAPI JSON API. Interactive OpenAPI docs are at `/docs` outside production. Except for `/health/live`, private routes require `Authorization: Bearer <Supabase access token>`. The backend derives owner identity from the verified token; clients must not supply `user_id`. Cross-owner resources return 404. Request validation errors use FastAPI's 422 response. Application routes use `/api/v1` by default.

## Health

| Method and route | Purpose |
| --- | --- |
| `GET /health/live` | Process liveness; does not test dependencies. |
| `GET /health/ready` | Executes `SELECT 1` and reports database and optional-provider configuration. |

## Profile and workspace

| Method and route | Purpose |
| --- | --- |
| `GET/PATCH /api/v1/me` | Read/update the signed-in profile. |
| `GET/PUT /api/v1/me/preferences` | Read/update theme and notification preferences. |
| `GET /api/v1/dashboard` | Owner-scoped workspace summary. |
| `GET/POST /api/v1/projects` | List/create projects; list accepts `q`, `status`, `sort`. |
| `GET/PATCH/DELETE /api/v1/projects/{project_id}` | Read/update/delete an owned project. |
| `POST /api/v1/projects/{project_id}/archive` | Archive or restore an owned project. |
| `GET/POST /api/v1/tasks` | List/create tasks; list accepts `q`, `status`, `priority`, `project_id`. |
| `GET/PATCH/DELETE /api/v1/tasks/{task_id}` | Read/update/delete an owned task. |
| `GET /api/v1/activity` | Paginated recorded activity; accepts `period`, `project_id`, `activity_id`. |
| `GET /api/v1/recent-access` | Recently opened owned projects and tasks. |
| `GET /api/v1/search?q=...` | Bounded categorized matches across projects, tasks, repositories and activity. Query length is 2–200 characters. |
| `GET /api/v1/analytics` | Current project/task metrics and recorded activity. `days` is 7/30/90, `grain` is day/week/month, with optional `project_id`. |

## Exports and reports

All export endpoints require authentication. Results are scoped to the owner. Table exports default to 500 rows and accept `limit` 1–2,000 plus `offset` 0–1,000,000. JSON responses include `total`, `limit`, `offset` and `items`; CSV responses use the same stable field set. Downloads set `Cache-Control: no-store` and `Content-Disposition`. `X-Export-Total` and `X-Export-Truncated` are exposed to browser clients.

| Method and route | Query | Purpose |
| --- | --- | --- |
| `GET /api/v1/exports/projects` | `format=json\|csv`, `limit`, `offset` | Export owned projects. |
| `GET /api/v1/exports/tasks` | `format=json\|csv`, optional owned `project_id`, `limit`, `offset` | Export owned tasks. |
| `GET /api/v1/exports/activity` | `format=json\|csv`, optional `project_id`, optional `days=7\|30\|90`, `limit`, `offset` | Export recorded activity, optionally filtered by project/date. Omit `days` for all history. |
| `GET /api/v1/exports/analytics` | `days=7\|30\|90`, `grain=day\|week\|month`, optional `project_id` | Export the selected analytics snapshot as JSON. |
| `GET /api/v1/exports/projects/{project_id}/report` | `format=markdown\|json` | Generate a project progress report from saved data; task detail is capped at 2,000 rows, while aggregate counts use all owned project tasks. |

CSV output prefixes dangerous spreadsheet formula cells with an apostrophe. Export files contain no internal owner ID. Do not treat these downloads as a backup or database snapshot.

## GitHub

| Method and route | Purpose |
| --- | --- |
| `GET /api/v1/integrations` | Reports provider configuration, connection, sync and webhook status. |
| `POST /api/v1/integrations/github/connect` | Start one-use, expiring OAuth state flow; returns authorization URL. |
| `GET /api/v1/integrations/github/callback` | OAuth callback; redirects to frontend and is hidden from OpenAPI. |
| `POST /api/v1/integrations/github/sync` | Manually sync repositories with pagination/conditional requests. |
| `GET /api/v1/integrations/github/repositories` | Search/filter/paginate synced repositories with `q`, `visibility`, `limit`, `offset`. |
| `GET /api/v1/integrations/github/repositories/{repository_id}` | Cached overview, branches, commits and pull-request/issue counts. |
| `GET/POST /api/v1/integrations/projects/{project_id}/repositories` | List or associate an owned repository with an owned project. |
| `DELETE /api/v1/integrations/projects/{project_id}/repositories/{repository_id}` | Remove an owned association. |
| `POST /api/v1/integrations/github/webhook` | Public GitHub webhook receipt; requires valid `X-Hub-Signature-256`, `X-GitHub-Delivery` and `X-GitHub-Event` headers. Body is capped at 1 MB. Returns 202 for new/duplicate valid deliveries. |

Webhook-supported events include `ping`, `push`, `issues`, `pull_request`, `repository` and `installation`. The handler records deduplicated delivery metadata; selected repository events invalidate cache and add safe activity to linked projects. Installation removal clears stored token ciphertext. It does not write to GitHub or trigger full repository synchronization. Webhook requests receive signature validation instead of user bearer authentication.

## Assistant

| Method and route | Purpose |
| --- | --- |
| `GET /api/v1/assistant/conversations` | List the signed-in user's conversations. |
| `GET /api/v1/assistant/conversations/{conversation_id}` | Read an owned conversation and messages. |
| `POST /api/v1/assistant/chat` | Ask a question using one owned project and bounded recent task/activity/history context. |
| `POST /api/v1/assistant/task-suggestions` | Generate validated task proposals; does not create tasks. |
| `POST /api/v1/assistant/project-insights` | Generate a seven-day summary with factual overdue, blocked, completion and activity-age data. |

AI routes return 503 with setup guidance when `GEMINI_API_KEY` is absent. Calls are limited to six per user per minute per backend process. Provider timeout/server failures are converted to non-sensitive errors; one retry is attempted after transient HTTP 5xx responses. Output is capped. Suggested tasks need a separate explicit create request. Optional integration status is not represented as a completed live call.

## Notifications and preferences

| Method and route | Purpose |
| --- | --- |
| `GET /api/v1/notifications` | Read history/unread count; also creates deduplicated due-task and milestone reminders. |
| `POST /api/v1/notifications/{notification_id}/read` | Mark one owned notification as read. |
| `POST /api/v1/notifications/read-all` | Mark all owned notifications as read. |

Notifications are in-app only. Due-date reminders are evaluated when the feed is fetched; no background scheduler or email provider is configured.
