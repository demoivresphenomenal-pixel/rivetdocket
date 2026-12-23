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
- `package.json`: added `@neon/auth ^0.8.2`.
- `.env.example`: documented the supplied Auth URL and required secret/database variables.
- `neon/roles/001_create_runtime_role.sql`: adds a dedicated `rivetdocket_app` login role with `NOBYPASSRLS`, no schema ownership, and no schema CREATE privilege.
- `neon/migrations/002_runtime_role_grants.sql`: defines explicit table grants and function EXECUTE permissions for the runtime role; public execution is revoked from the migration's application functions.

These are source changes only. They have not yet been installed, built, or runtime-tested.

## Known incomplete / transitional code

- Password reset actions and the legacy callback route still use Supabase Auth. They must be ported to Neon Auth before removing Supabase dependencies.
- Dashboard, onboarding, obligations, contractors, tenders, documents, activity, reminders, and cron still contain Supabase/PostgREST/Storage dependencies.
- The dashboard still queries Supabase after authentication; the new Neon Auth sign-in must not be treated as a complete working application until the data layer is ported.
- No `package-lock.json` is currently tracked on this branch. Install dependencies in the Codespace and generate/commit the npm lockfile.
- The auth endpoint was supplied by the user but has not been independently health-checked from this workflow.
- The Neon Auth cookie secret has not been generated or configured locally. Never commit it.
- `DATABASE_URL` is still not configured. The runtime-role setup and grants are committed as SQL files but have not been executed; the role password must be set outside Git in Neon Console or a secret manager.

## Security and architecture findings still open

- The schema and runtime-grant SQL are not yet validated against a live Neon development database. RLS must be tested under the dedicated non-owner role before application use.
- Several routes select the first organization membership with `limit(1)`. Replace with explicit active-organization selection.
- Existing document upload validates file signatures and enforces a 4 MiB application limit. Preserve unless deliberately changed.
- Reminder worker sends before inserting a delivery record; uniqueness alone does not prevent concurrent duplicate sends. Add atomic claim/lease handling.

## Next execution gates

1. Configure `NEON_AUTH_COOKIE_SECRET` locally (32+ characters) and install dependencies; generate and commit `package-lock.json`.
2. Run typecheck/build and resolve actual SDK/API integration errors before further porting.
3. Port reset/recovery to Neon Auth and remove the legacy Supabase callback.
4. On the isolated Neon development database, run `neon/roles/001_create_runtime_role.sql` as the database owner, set the role password securely, then run `001_initial_schema.sql` followed by `002_runtime_role_grants.sql`; configure `DATABASE_URL` with the runtime role only.
5. Review and test SQL grants, helper functions, RLS, and pooled transaction identity on the development branch.
6. Port the first complete vertical slice: Neon sign-up/login → verified session → profile upsert → organization bootstrap → active workspace selection → dashboard read.
7. Port remaining modules, private file storage, and idempotent reminders; then run cross-tenant tests.
8. Production cutover only after explicit approval and acceptance tests.

## Operational safeguards

- `main` and production remain unchanged.
- Do not paste database passwords, API keys, or cookie secrets into chat or Git.
- Do not use the schema-owner credential in application runtime.
- Do not run destructive migrations or deploy the new backend until the isolated development branch passes acceptance tests.
