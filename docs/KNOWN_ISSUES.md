# Known issues and operational limits

## Pending external verification

- A real PostgreSQL/Supabase deployment has not been configured. Migration behavior and RLS under the target database role remain to be verified against the owner's infrastructure.
- Supabase signup, email confirmation, login, refresh and live JWT validation were not exercised with a real project.
- GitHub App OAuth, live repository synchronization, API rate limits and installation revocation were tested through isolated adapters only. Configure a real read-only App before using the feature.
- GitHub webhook processing is implemented and tested with signed fixture requests; a live GitHub webhook has not been delivered. Webhook activity updates linked project timelines and cache state; full repository synchronization remains manual.
- Gemini request handling is mock-tested only. The backend default is Gemini 3.8 Flash, but generation must be verified with a real API key and enabled model access. Google currently recommends the Interactions API for new work; this adapter still uses the compatible GenerateContent API and may need a later protocol migration.
- No production hosting project, domain, database backup or monitoring service is provisioned. Deployment manifests are not a completed deployment.

## Product/architecture limits

- The product is for one developer. Team workspaces, invitations, roles, assignment, comments and shared projects are outside the approved product specification.
- Notifications are in-app only. Reminder events are generated when the feed is read (the client polls while open); there is no email provider or backend scheduler.
- Analytics reports only events recorded by DevSphere and cannot reconstruct earlier project/task history.
- AI request throttling is in-memory per process. It is not a global cross-worker quota.
- The GitHub integration is read-only. Webhooks do not push commits, change branches, merge pull requests, create DevSphere tasks or trigger full repository sync.
- Webhook delivery records have no scheduled retention job yet. Add and verify a retention policy before sustained high-volume webhook traffic.
- Project progress reports include at most 2,000 task detail rows; aggregate task counts cover the full project. Table exports use pages up to 2,000 rows and require adjusting the offset to fetch subsequent pages.
- Existing end-to-end browser tests do not cover an authenticated full workflow because external Supabase credentials are unavailable. Offline API and component tests cover selected authenticated behaviors using test identity overrides.

## Deliberate non-goals

- No fake provider credentials, demo provider success, background email delivery, automatic GitHub writes, fabricated productivity scoring or seeded user data.
- No claim of fully accepted production readiness until the credential-dependent checks above pass.
