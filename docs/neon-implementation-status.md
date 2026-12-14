# Neon Migration — Implementation Status

Last updated: 2026-12-14
Working branch: `neon-migration-v1`
Production/default branch: `main` (unchanged)

## Completed in this branch

- `docs/neon-migration-plan.md`: staged migration strategy, architecture, acceptance criteria and cutover safeguards.
- `docs/supabase-usage-inventory.md`: current application coupling inventory and migration risks.
- `neon/migrations/001_initial_schema.sql`: first Neon-native schema draft, with opaque text identity references, core RivetDocket tables, RLS policies, tenant helper functions, atomic organization bootstrap and atomic tender-item replacement.

## Verified architecture facts

- Existing application routes and server actions depend extensively on Supabase Auth and PostgREST. The database replacement requires a server-side SQL repository layer; changing the connection string is insufficient.
- Existing app reads a user's first membership in several routes. That is ambiguous for multi-organization users and must be replaced with an explicit active-organization model or a database-enforced one-organization-per-user V1 rule.
- Existing document upload validates file signatures and enforces 4 MiB in application code. The old schema allowed 20 MiB. The draft Neon schema aligns its document metadata limit to the current 4 MiB application behavior.
- Reminder delivery has a unique key in the existing schema, but the cron send-before-insert pattern can still race under overlapping invocations. Port with a claim/lease or another atomic idempotency strategy.
- Neon Auth is a separate managed service configured per branch. It is not provisioned merely by installing an SDK.
- The currently opened Neon Next.js quickstart uses `@neondatabase/auth`, while the current SDK repository README marks that package deprecated and points to `@neon/auth`. Resolve the supported package name and version against the live Neon docs/registry before adding dependencies. Do not pin a deprecated SDK from an old guide.
- Neon Object Storage is S3-compatible, but regional availability and branch credentials must be checked in the actual project before choosing it for production.

## Not yet done

- No Neon API authentication verified.
- No Neon project/branch inspected or provisioned.
- No Neon Auth endpoint enabled or configured.
- No storage bucket or credentials provisioned.
- No SQL migration executed.
- No runtime role/grants configured.
- No Supabase application code replaced.
- No package dependencies changed.
- No build, lint, typecheck, E2E, or live tenant-isolation tests run on this branch.
- No production settings, data, or deployment changed.

## Mandatory next gates

1. Verify Neon CLI identity and inspect the exact target project and branches.
2. Enable Neon Auth on a dedicated development branch; record its Auth URL and verify the current SDK package/version/API.
3. Provision a non-owner application database role with least-privilege grants. The application must never connect as the schema owner.
4. Review and test `001_initial_schema.sql` on a disposable Neon branch; fix all SQL/runtime errors before marking it deployable.
5. Implement and test a transaction wrapper that sets verified `app.user_id` with transaction-local scope and always resets on commit/rollback through the connection pool.
6. Port one vertical slice first: sign-in/session → profile upsert → organization bootstrap → dashboard read. Test cross-tenant denial before porting remaining modules.
