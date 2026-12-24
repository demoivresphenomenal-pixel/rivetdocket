# Neon Migration — Implementation Status

Last updated: 2026-12-24
Working branch: `neon-migration-v1`
Production/default branch: `main` (unchanged)

## Decisions confirmed

- **Identity provider:** Neon Managed Auth.
- **SDK:** `@neon/auth` (current package; `@neondatabase/auth` is deprecated).
- **Auth endpoint supplied:** `https://ep-plain-lab-bew0v7hw.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth`.
- **Database:** Neon Postgres.
- **Data strategy:** clean start. The app has no real data, so no Supabase data migration is required.
- **Application authorization:** RivetDocket-owned organization membership and roles.
- **Tenant isolation:** PostgreSQL RLS with verified server session mapped into transaction-local `app.user_id`; runtime database role must be a non-owner without `BYPASSRLS`.

## Implemented on this branch

- `docs/neon-migration-plan.md`: target architecture and migration sequence.
- `neon/migrations/001_initial_schema.sql`: first Neon-native schema draft; still requires SQL security review and tests.
- `src/lib/auth/server.ts`: Neon Auth server instance using `createNeonAuth`, branch Auth URL environment variable, and server-only cookie secret.
- `src/app/api/auth/[...path]/route.ts`: Neon Auth API handler.
- `proxy.ts`: Neon Auth middleware configured with RivetDocket's current `/login` route and public routes.
- `src/app/auth/actions.ts`: sign-in, sign-up, and sign-out actions switched to Neon Auth.
- `package.json`: added `@neon/auth ^0.8.2` and `@neondatabase/serverless ^1.0.2`.
- `.env.example`: documented the supplied Auth URL and required secret/database variables.
- `neon/roles/001_create_runtime_role.sql`: adds a dedicated `rivetdocket_app` login role with `NOBYPASSRLS`, no schema ownership, and no schema CREATE privilege.
- `neon/migrations/002_runtime_role_grants.sql`: defines explicit table grants and function EXECUTE permissions for the runtime role; public execution is revoked from the migration's application functions.
- `@neondatabase/serverless` added to `package.json` for Node-side pooled PostgreSQL connections.
- `src/lib/db/pool.ts`: lazy server-only pool and transaction wrapper that sets `app.user_id` with transaction-local `set_config(..., true)` on the same connection.
- `src/lib/db/authenticated.ts`: obtains the current user from the Neon Auth server SDK and exposes an authenticated transaction wrapper.
- `src/lib/db/profile.ts`: synchronizes the verified auth identity into the RivetDocket profile table.
- Onboarding and dashboard pages/actions now use Neon Postgres for profile creation, organization bootstrap, membership lookup, and dashboard reads.
- `scripts/neon-tenant-isolation-probe.mjs`: read-only RLS probe for two synthetic tenants and checks that the connected role is not an owner, superuser, or `BYPASSRLS` role.
- `tests/e2e/neon-acceptance.spec.ts`: browser acceptance test for Neon Auth signup, onboarding, organization creation, and dashboard rendering (`npm run test:neon-acceptance`).
- `create_organization()` now checks profile existence and enforces the V1 single-workspace rule inside the security-definer transaction, preventing duplicate workspace creation through concurrent/replayed form submissions.

These are source changes only. They have not yet been installed, built, or runtime-tested.

## Known incomplete / transitional code

- Password reset actions and the legacy callback route still use Supabase Auth. They must be ported to Neon Auth before removing Supabase dependencies.
- Dashboard, onboarding, obligations, contractors, tenders, documents, activity, reminders, and cron still contain Supabase/PostgREST/Storage dependencies.
- No `package-lock.json` is currently tracked on this branch. Install dependencies in the Codespace and generate/commit the npm lockfile.
- The auth endpoint was supplied by the user but has not been independently health-checked from this workflow.
- The Neon Auth cookie secret has not been generated or configured locally. Never commit it.
- `DATABASE_URL` is still not configured. The runtime-role setup and grants are committed as SQL files but have not been executed; the role password must be set outside Git in Neon Console or a secret manager.
- The dependency lockfile has not been regenerated/committed; run `npm install` in Codespaces after pulling this branch.
- The new code has not yet been installed, typechecked, built, or exercised against Neon. No live tenant-isolation result is claimed.

## Security and architecture findings still open

- The schema and runtime-grant SQL are not yet validated against a live Neon development database. RLS must be tested under the dedicated non-owner role before application use.
- Several routes select the first organization membership with `limit(1)`. Replace with explicit active-organization selection.
- Existing document upload validates file signatures and enforces a 4 MiB application limit. Preserve unless deliberately changed.
- Reminder worker sends before inserting a delivery record; uniqueness alone does not prevent concurrent duplicate sends. Add atomic claim/lease handling.

## Next execution gates

1. Configure `NEON_AUTH_COOKIE_SECRET` locally (32+ characters), then run `npm install` in Codespaces to install the driver and generate `package-lock.json`.
2. Run `npm run typecheck`, `npm run lint`, and `npm run build`; resolve any SDK/driver integration errors.
3. On the isolated Neon development database, run `neon/roles/001_create_runtime_role.sql` as the database owner, set the role password securely, then run `001_initial_schema.sql` followed by `002_runtime_role_grants.sql`; configure `DATABASE_URL` with the runtime role only.
4. Run the signup-to-dashboard browser acceptance test with a dedicated Neon Auth test account using `NEON_ACCEPTANCE_EMAIL`, `NEON_ACCEPTANCE_PASSWORD`, and optionally `NEON_ACCEPTANCE_FULL_NAME` / `NEON_ACCEPTANCE_ORG_NAME`. If Neon Auth email verification is enabled, complete verification and sign in before rerunning the onboarding/dashboard portion.
5. Create synthetic Alpha/Beta users, organizations, and obligations, then run `npm run test:neon-tenant-isolation` with the documented `NEON_ALPHA_*` and `NEON_BETA_*` fixture variables. Do not claim isolation until the live probe passes.
6. Port password recovery, remaining obligations/contractors/tenders/activity/reminders modules, private document storage, and atomic reminder delivery.
6. Production cutover only after explicit approval and acceptance tests.

## Operational safeguards

- `main` and production remain unchanged.
- Do not paste database passwords, API keys, or cookie secrets into chat or Git.
- Do not use the schema-owner credential in application runtime.
- Do not run destructive migrations or deploy the new backend until the isolated development branch passes acceptance tests.
