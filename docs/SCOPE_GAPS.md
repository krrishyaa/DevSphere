# Scope Gaps and Assumptions

No earlier product specification or implementation was present in the workspace. The supplied implementation brief is the initial scope authority.

| Gap | Working assumption | Effect |
| --- | --- | --- |
| PostgreSQL 18 service is running locally, but its password and target database are not available | Keep PostgreSQL as the required runtime database; use injected SQLite only in tests | No local DB was modified; live DB readiness/migrations cannot be demonstrated until `DATABASE_URL` is configured |
| Supabase project credentials are unavailable | Implement browser email-auth wiring and backend JWT verification, but report auth as unconfigured | Real sign-up/login cannot be exercised in this workspace |
| GitHub App credentials/install flow are unspecified | Implement a disconnected adapter boundary and settings status; do not store tokens or imply connection | Repository listing is unavailable until app installation authorization is implemented/configured |
| Product branding/assets were not provided | Use a restrained dark-first developer workspace identity with CSS tokens and Lucide icons | Visual choices remain replaceable |
| Email verification/reset delivery depends on Supabase project settings | Wire Supabase Auth flows and expose clear errors | Actual email delivery is provider-dependent |

These assumptions do not add product capabilities beyond the supplied first-milestone scope.
