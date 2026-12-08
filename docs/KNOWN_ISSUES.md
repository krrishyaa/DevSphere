# Known issues and operational limits

## Pending external verification

- The Supabase project is active and the app schema is migrated with RLS enabled on every app table. The local FastAPI process still needs the session-pooler URL and database password in ignored `backend/.env` before readiness and SQLAlchemy runtime behavior can be verified.
- Supabase Auth health is live-verified; signup, email confirmation, login, refresh and JWT validation still need a test account and configured redirect.
- GitHub App OAuth, live repository synchronization, API rate limits and installation revocation were tested through isolated adapters only. Configure a real read-only App before using the feature.
- GitHub webhook processing is implemented and tested with signed fixture requests; a live GitHub webhook has not been delivered. Webhook activity updates linked project timelines and cache state; full repository synchronization remains manual.
- Gemini model-list access is live-verified, but GenerateContent timed out after 75 seconds on both the default model and the documented latest alias. The adapter uses low thinking and a longer timeout; do not rely on the assistant until a generation completes. Google currently recommends the Interactions API for new work; this adapter still uses GenerateContent.
- No production hosting project, domain, database backup or monitoring service is provisioned. Deployment manifests are not a completed deployment.

## Product/architecture limits

- The product is for one developer. Team workspaces, invitations, roles, assignment, comments and shared projects are outside the approved product specification.
- Notifications are in-app only. Reminder events are generated when the feed is read (the client polls while open); there is no email provider or backend scheduler.
- Analytics reports only events recorded by DevSphere and cannot reconstruct earlier project/task history.
- AI request throttling is in-memory per process. It is not a global cross-worker quota.
- The GitHub integration is read-only. Webhooks do not push commits, change branches, merge pull requests, create DevSphere tasks or trigger full repository sync.
- Webhook delivery records have no scheduled retention job yet. Add and verify a retention policy before sustained high-volume webhook traffic.
- Project progress reports include at most 2,000 task detail rows; aggregate task counts cover the full project. Table exports use pages up to 2,000 rows and require adjusting the offset to fetch subsequent pages.
- Existing end-to-end browser tests do not cover an authenticated full workflow because no test account is available. Offline API and component tests cover selected authenticated behaviors using test identity overrides.

## Deliberate non-goals

- No fake provider credentials, demo provider success, background email delivery, automatic GitHub writes, fabricated productivity scoring or seeded user data.
- No claim of fully accepted production readiness until the credential-dependent checks above pass.
