# RivetDocket — Neon Migration Plan (V1)

Status: planning baseline only. No production database or live deployment has been changed.

## Objective

Replace the current Supabase backend with Neon while preserving RivetDocket's existing product behavior and strengthening tenant isolation. The migration must be incremental, reversible, and tested before any production cutover.

## Current verified codebase findings

- Next.js 16.5.0 / React 19.2.
- Dependencies include `@supabase/ssr` and `@supabase/supabase-js`.
- `src/lib/supabase/server.ts` and `src/lib/supabase/client.ts` construct Supabase clients.
- `proxy.ts` refreshes Supabase claims and cookies.
- `.env.example` contains Supabase public URL/key and a server-only service-role key.
- The initial SQL migration references `auth.users`, `auth.uid()`, Supabase roles, and Supabase Storage objects/buckets.
- Organization bootstrap is implemented by `public.create_organization(text)` using `auth.uid()`.

These are coupled backend assumptions. Changing environment variables alone will not migrate the application.

## Target V1 architecture

1. **PostgreSQL:** Neon Postgres as the system of record. Use a server-only database client; do not expose database credentials to browser code.
2. **Identity:** Evaluate Neon Managed Better Auth for sign-up, sign-in, sessions, recovery, and user identity. Confirm the exact SDK, endpoints, supported configuration, and project entitlement before implementation.
3. **Authorization:** Keep organization membership and application roles in RivetDocket's own schema. Every sensitive server action must derive the user ID from a verified session and check membership/role on the server.
4. **Tenant isolation:** Implement database-level defense in depth. If using PostgreSQL RLS with transaction-scoped identity context, establish it only inside a transaction on the same pooled connection, use transaction-local settings, force RLS where appropriate, and test pool reuse/reset behavior. Never trust a tenant ID supplied by the browser as proof of membership.
5. **Document storage:** Use a private S3-compatible object store (Neon Object Storage if available and suitable for this project; otherwise a compatible provider). Store object keys and metadata in Postgres. Authorize every upload/download server-side and issue short-lived signed URLs only after tenant checks.
6. **Reminders/email:** Keep existing application routes and scheduled-job pattern for V1. Do not add Neon Functions, Realtime, or AI Gateway unless a demonstrated product requirement justifies them.

## Migration sequence

### Phase 0 — baseline and inventory
- Preserve `main` and current Supabase deployment.
- Inventory all Supabase imports, auth calls, RPC calls, storage operations, environment variables, SQL migrations, and tests.
- Record baseline build, lint, typecheck, and existing E2E results.

### Phase 1 — schema and database adapter
- Create a Neon-specific migration set; do not edit historical Supabase migrations as if they were Neon migrations.
- Replace Supabase auth foreign keys with a stable application identity reference after the selected auth provider's schema/ID contract is verified.
- Preserve organizations, organization_members, contractors, obligations, documents, tender_packs, tender_pack_items, and audit_events semantics.
- Implement least-privilege database roles and grants; keep privileged credentials server-only.
- Port triggers and constraints, then validate with a clean database.

### Phase 2 — authentication and authorization
- Implement the selected auth provider's server-side session verification.
- Replace the Supabase proxy/session refresh behavior with the provider's supported Next.js integration.
- Reimplement organization bootstrap atomically: create organization, create owner membership, and append audit event in one transaction.
- Ensure membership revocation takes effect on the next authorized request.
- Add tests for anonymous access, cross-tenant reads/writes, role boundaries, revoked membership, logout, and expired sessions.

### Phase 3 — private document storage
- Replace Supabase Storage APIs and policies.
- Validate maximum size (currently 20 MiB), allowed file types, content type, safe object naming, tenant ownership, overwrite rules, and download authorization.
- Do not expose public bucket access. Persist object metadata and checksums; handle orphaned objects and failed DB writes safely.

### Phase 4 — cutover readiness
- Add sanitized environment variables to `.env.example`.
- Run build, lint, typecheck, unit/E2E tests, and live tenant-isolation probes against an isolated Neon branch.
- Verify backup/restore and migration rollback procedures.
- Only cut over production after explicit approval and successful acceptance tests.

## Security acceptance criteria

- No browser bundle contains a database URL, API key, or privileged storage credential.
- Every tenant-owned read/write is authorized server-side against the authenticated user and organization membership.
- Cross-tenant access tests fail closed for all CRUD operations, document URLs, tender packs, and audit events.
- Database roles have only the required privileges; no broad anonymous/public grants.
- RLS context, if used, is transaction-local and cannot leak across pooled requests.
- Session expiry, logout, and membership revocation are tested.
- Private files cannot be fetched by guessing object keys or changing organization IDs.
- Audit events are written atomically with the protected operation where required.

## Deferred for V1

- Neon AI Gateway
- Neon Realtime
- Neon Functions, unless a concrete serverless workload requires them
- AI document extraction and automated compliance interpretation

## Open decisions to verify before implementation

- Neon Managed Better Auth availability, supported Next.js integration, and exact configuration for the selected Neon project.
- Neon Object Storage availability, pricing/limits, S3 compatibility details, and regional suitability; otherwise select an alternative private S3-compatible provider.
- Whether existing Supabase user accounts or data need migration, or whether V1 will start with a clean user database.
- Whether any existing production data must be preserved. No data migration or destructive operation is authorized by this plan.

## Operational rule

Do not remove Supabase dependencies, alter production environment variables, run destructive migrations, or deploy the new backend until the Neon project is authenticated, inspected, and an isolated test branch passes acceptance tests.
