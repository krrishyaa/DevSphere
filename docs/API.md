# DevSphere API contract

The backend is a FastAPI JSON API. Interactive OpenAPI docs are at `/docs` outside production. Except for `/health/live`, private routes require `Authorization: Bearer <Supabase access token>`. The backend derives the owner from the verified JWT; request bodies never choose an owner. Cross-owner resource reads return 404.

All application routes use the configured prefix, `/api/v1` by default. JSON field names are snake_case. List endpoints validate their filters and cap explicit page sizes.

## Core workspace

| Method and route | Purpose |
| --- | --- |
| `GET /health/live`, `GET /health/ready` | Process liveness and configured dependency readiness |
| `GET /api/v1/me`, `PATCH /api/v1/me` | Read/update the signed-in profile |
| `GET /api/v1/me/preferences`, `PUT /api/v1/me/preferences` | Theme and notification preferences |
| `GET /api/v1/dashboard` | Owner-scoped workspace summary |
| `GET/POST /api/v1/projects` | List/create projects; list supports `q`, `status`, and `sort` |
| `GET/PATCH/DELETE /api/v1/projects/{project_id}` | Read/update/delete an owned project |
| `POST /api/v1/projects/{project_id}/archive` | Archive or restore an owned project |
| `GET/POST /api/v1/tasks` | List/create tasks; list supports `q`, `status`, `priority`, and `project_id` |
| `GET/PATCH/DELETE /api/v1/tasks/{task_id}` | Read/update/delete an owned task |
| `GET /api/v1/activity` | Paginated activity; supports `period`, `project_id`, and `activity_id` |
| `GET /api/v1/recent-access` | Recently opened projects and tasks |
| `GET /api/v1/search?q=...` | Categorized project, task, repository, and activity matches (2–200 characters) |
| `GET /api/v1/analytics` | Current project/task counts, per-project task completion, progress distribution, and activity timeline; `days` 7/30/90, `grain` day/week/month, optional `project_id` |

## GitHub

| Method and route | Purpose |
| --- | --- |
| `GET /api/v1/integrations` | Actual provider configuration and connection status |
| `POST /api/v1/integrations/github/connect` | Start a one-use, expiring OAuth state flow; returns an authorization URL |
| `GET /api/v1/integrations/github/callback` | OAuth callback; hidden from OpenAPI because the provider redirects to it |
| `POST /api/v1/integrations/github/sync` | Paginated repository synchronization with conditional requests |
| `GET /api/v1/integrations/github/repositories` | Search/filter/paginate repositories with `q`, `visibility`, `limit`, `offset` |
| `GET /api/v1/integrations/github/repositories/{repository_id}` | Cached repository overview, branches, commits, pull-request and issue counts |
| `GET/POST /api/v1/integrations/projects/{project_id}/repositories` | List or associate an owned repository with an owned project |
| `DELETE /api/v1/integrations/projects/{project_id}/repositories/{repository_id}` | Remove an association |

## Assistant

| Method and route | Purpose |
| --- | --- |
| `GET /api/v1/assistant/conversations` | List the signed-in user’s conversations |
| `GET /api/v1/assistant/conversations/{conversation_id}` | Read an owned conversation and its messages |
| `POST /api/v1/assistant/chat` | Ask a question with one owned project as context |
| `POST /api/v1/assistant/task-suggestions` | Generate validated task proposals; does not create tasks |
| `POST /api/v1/assistant/project-insights` | Generate a seven-day summary plus factual overdue, blocked, completed, and activity-age data |

AI routes return 503 with `GEMINI_API_KEY` setup guidance when Gemini is not configured, and 429 after six provider requests per user per minute per backend process. Suggestions require a separate, explicit task-creation request from the user.

## Notifications

| Method and route | Purpose |
| --- | --- |
| `GET /api/v1/notifications` | Read history and unread count; also creates deduplicated due-task and milestone reminders |
| `POST /api/v1/notifications/{notification_id}/read` | Mark one owned notification as read |
| `POST /api/v1/notifications/read-all` | Mark all owned notifications as read |

Notifications are in-app only. Due-date reminders are evaluated when the notification list is fetched; no scheduled worker or email provider is configured.
