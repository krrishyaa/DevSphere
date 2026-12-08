# Security audit

## Scope and method

This review covers the current application source, production settings validators, API ownership patterns, migrations, integration adapters, frontend configuration boundaries and the offline security-focused regression tests. It is a code review, not a penetration test or a certification. Production infrastructure and external accounts were unavailable.

## Findings addressed in this milestone

| Area | Finding | Change and evidence |
| --- | --- | --- |
| Production origins | Wildcard CORS and insecure HTTP origins could previously be accepted. | Explicit origin-only CORS validation; production requires HTTPS frontend, Supabase and CORS origins. Settings tests cover invalid/missing production values. |
| Database transport | Production database configuration could omit TLS. | Production requires a PostgreSQL URL with `sslmode=require`, `verify-ca` or `verify-full`. |
| Readiness diagnostics | GitHub readiness used obsolete fields and could report the wrong configured state. | Readiness now uses the active GitHub OAuth adapter settings and separately reports webhook/Gemini states. |
| API response headers | Browser could not inspect export download headers under CORS. | Only required download metadata headers are exposed. |
| Browser/API hardening | Basic response/browser security policy headers were missing. | API and Vercel return `nosniff`, frame denial, referrer and permissions policies; HTTPS deployments add HSTS and a restrictive CSP. |
| Owner-matching relationships | A compromised or buggy application write could link records across users despite service checks. | New composite owner-matching foreign keys cover repositories, project-repository links and assistant messages. |
| Webhook authenticity and replay | Webhook signature checking and duplicate handling were absent. | HMAC-SHA256 verified with constant-time comparison before payload processing; request body limited to 1 MB; delivery ID and payload hash are unique; only bounded allow-listed metadata is recorded. Offline tests cover invalid signatures, oversize payloads, duplicates and revocation handling. |
| CSV exports | Spreadsheet formula cells could execute when opened. | Export service escapes formula-leading CSV cells. Tests assert formula-prefix escaping. |
| Export privacy | New exports needed owner checks and resource bounds. | Export queries scope by authenticated owner, validate project ownership, limit page size to 2,000 and avoid exporting internal user IDs. Tests cover pagination and cross-owner 404s. |
| AI context and actions | Context could include unrelated user data or allow unsafe/unconfirmed writes. | Context is limited to the selected owned project, bounded tasks/activity/history; stored content is labeled untrusted; model has no tools; task proposals are schema-validated and saved only through a separate user action. |

## Existing controls

- Supabase access tokens are verified against the configured issuer and JWKS, with signature, algorithm allow-list, audience, expiration and required subject checks.
- API ownership is derived from the verified identity, never request-supplied `user_id`. Unknown/cross-owner records are returned as 404.
- Database rows use foreign keys and owner-scoped queries; RLS policies are enabled by the initial migration for user-owned tables in Supabase PostgreSQL. API authorization remains required independently.
- OAuth state is random, hashed in storage, expires after ten minutes and is consumed before the token exchange.
- GitHub tokens are encrypted with Fernet before database persistence. GitHub operations remain read-only.
- Provider secrets are backend-only; public frontend variables are explicitly `VITE_*` Supabase client settings.
- Error responses do not echo unexpected exception details. Logging records exception types rather than request payloads or secrets.
- Integration statuses reflect disabled/unconfigured/configured/connected states rather than fabricated provider responses.

## Residual risks and limits

- Local live checks now cover PostgreSQL TLS connectivity/readiness, Supabase Auth health and minimal Gemini generation. Staging verification is still needed for the deployed database role/RLS behavior, full JWT lifecycle, GitHub OAuth/webhooks, provider error paths and backup/restore. No third-party penetration test was performed.
- AI throttling is per backend process in memory. Multiple workers or replicas do not share the six-requests-per-minute allowance; use a shared rate-limit store before relying on a global limit.
- GitHub webhook delivery records do not yet have a scheduled retention/cleanup job. Plan retention and operational cleanup before sustained high-volume production use.
- The webhook endpoint is publicly reachable by design and depends on correct secret provisioning, TLS at the host and GitHub HMAC verification. Do not expose the secret in logs or frontend configuration.
- The API CSP is deliberately restrictive for production API responses; confirm reverse-proxy/provider behavior during deployment. The Vercel frontend CSP must be updated if new external browser origins are introduced.
- No email delivery exists. Notification data is only available inside the authenticated application.

## Current disposition

No critical issue was observed in the inspected implementation or offline suite. The fixes above have focused tests, but this is not evidence of production security. Complete the staging checks in [Deployment](DEPLOYMENT.md) before storing real user/provider data in a deployed instance.
