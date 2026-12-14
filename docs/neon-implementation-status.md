# Neon Migration — Implementation Status

Last updated: 2026-12-14
Working branch: `neon-migration-v1`
Production/default branch: `main` (unchanged)

## Decisions confirmed

- **Identity provider:** Neon Managed Auth.
- **SDK direction:** current `@neon/auth` package. Do not install deprecated `@neondatabase/auth`.
- **Database:** Neon Postgres.
- **Data strategy:** clean start. The app has no real data, so do not build or run a Supabase data migration.
- **Application authorization:** RivetDocket-owned organization membership and roles, independent of Neon Auth's authentication function.
- **Tenant isolation:** PostgreSQL RLS with a verified server session mapped into transaction-local `app.user_id`; the app must use a non-owner runtime role.

## Completed in this branch

- `docs/neon-migration-plan.md`: staged migration plan and confirmed target architecture.
- `docs/supabase-usage-inventory.md`: Supabase coupling inventory and migration risks.
- `neon/migrations/001_initial_schema.sql`: Neon-native schema draft with core RivetDocket tables, RLS policies, helper functions, organization bootstrap, and tender-item replacement.

## Verified codebase findings

- The application still has active Supabase Auth, PostgREST, and Storage dependencies across routes and server actions. A connection-string change is not a migration.
- Several routes select the first organization membership with `limit(1)`. This is ambiguous for multi-organization users and must become explicit active-organization selection.
- Existing document upload validates file signatures and enforces a 4 MiB application limit. Preserve this limit unless intentionally changed.
- The reminder worker currently sends before inserting a delivery record; a uniqueness constraint alone does not prevent overlapping workers from sending duplicate email. Port using an atomic claim/lease strategy.
- Neon Auth is a managed service configured per Neon branch; installing an SDK does not enable it.
- The legacy `@neondatabase/auth` package is deprecated. Current package direction is `@neon/auth`; confirm exact installed exports and Next.js compatibility when dependencies are added.
- The current SQL draft is not deployable: runtime grants and function execution restrictions are unfinished, and RLS must be tested under a non-owner role.

## Not yet done

- Neon API/CLI authentication has not been verified.
- Target Neon project and development branch have not been inspected in this workflow.
- Neon Auth has not been confirmed enabled; the branch-specific Auth URL is not yet configured.
- Current Neon Auth SDK has not yet been installed in the repository.
- No Neon SQL migration has been executed.
- No non-owner runtime role or grants have been provisioned and tested.
- No Supabase application code has been replaced.
- No storage provider/bucket has been provisioned.
- No build, lint, typecheck, E2E, or live tenant-isolation tests have been run against Neon.
- No production settings, data, or deployment have been changed.

## Next execution gates

1. In the Neon Console, open the intended development branch and enable Neon Auth. Copy the branch Auth URL into the local environment; do not share secrets in chat.
2. Confirm a database connection for that same development branch and provision a separate non-owner runtime role.
3. Install and lock the current `@neon/auth` release and its compatible Next.js integration; confirm its actual exports in the Codespace.
4. Implement the auth handler, middleware, session retrieval, server-only database client, and transaction-local identity wrapper.
5. Port one vertical slice: signup/login → verified session → profile upsert → organization bootstrap → explicit workspace selection → dashboard read.
6. Test RLS and role restrictions with two synthetic users in two organizations before porting the remaining application modules.
