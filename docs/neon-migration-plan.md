# RivetDocket — Neon Migration Plan (V1)

Status: implementation in progress on `neon-migration-v1`. The default branch and production backend remain unchanged. The application has no real records to migrate; V1 will start with an empty Neon database and new user accounts.

## Target architecture (decision)

1. **Database:** Neon Postgres, accessed only from server-side code through a dedicated least-privilege runtime role. Do not expose `DATABASE_URL` or privileged credentials to browser code.
2. **Identity:** Neon Managed Auth using the current `@neon/auth` SDK. Do not use the deprecated `@neondatabase/auth` package, self-host Better Auth, or maintain a second identity system.
3. **Application authorization:** RivetDocket owns its `profiles`, `organizations`, and `organization_members` tables and role model. Neon Auth authenticates the user; RivetDocket decides which organization and actions that user is authorized to access.
4. **Tenant isolation:** Use PostgreSQL RLS as defense in depth. The Next.js server must obtain the user from a verified Neon Auth session, then set `app.user_id` with transaction-local scope on the same database transaction/connection that performs protected queries. Never accept a submitted user ID or organization ID as proof of authorization. Never set identity as a session-wide variable on a pooled connection.
5. **Database roles:** Schema migrations run with an administrative/migration credential. Runtime queries use a separate non-owner role without `BYPASSRLS`. The runtime role must not own protected tables. `neon/roles/001_create_runtime_role.sql` provisions the restricted login role; `neon/migrations/002_runtime_role_grants.sql` applies explicit table grants and function execution ACLs after the baseline schema. Set its password outside Git. These scripts still require execution and verification on the isolated development database.
6. **Documents:** Use private S3-compatible object storage. Confirm Neon Object Storage availability and credentials in the actual project before selecting it; otherwise use a private compatible provider. Keep object keys and metadata in Postgres and authorize every operation server-side.
7. **Reminders:** Retain the existing scheduled-job model for V1. Use a database-backed claim/lease or equivalent atomic idempotency mechanism before sending to prevent overlapping jobs from delivering duplicates.

## Neon Auth integration contract

- Package: `@neon/auth`; verify and pin the current compatible release during implementation. The legacy `@neondatabase/auth` package is deprecated.
- Next.js server integration: `createNeonAuth` from `@neon/auth/next/server`; configure it with the branch-specific `NEON_AUTH_BASE_URL` and a server-only `NEON_AUTH_COOKIE_SECRET` of at least 32 characters.
- Client integration: `createAuthClient` from the supported `@neon/auth/next` entry point, configured with the public Neon Auth URL.
- API handler and middleware must use the installed SDK's exported methods and HTTP verbs; validate the exact exports against the installed package before committing the runtime integration.
- Server authorization must use the verified server session's `user.id`. Do not mistake the opaque session-cookie token for a JWT. If a database JWT is needed for a later Data API integration, obtain it using the SDK's documented server token method; do not decode an unverified browser-supplied token.
- Neon Auth must first be enabled on a dedicated development branch in the Neon Console. Installing the SDK does not provision or enable the managed service.
- Authentication UI may use custom RivetDocket forms initially. Avoid adopting a large UI component stack until the auth flow is working.

## Migration sequence

### Phase 0 — baseline and inventory
- Preserve `main` and the current Supabase deployment.
- Inventory Supabase imports, auth calls, RPC calls, storage operations, environment variables, SQL migrations, and tests.
- Record baseline build, lint, typecheck, and E2E results.

### Phase 1 — Neon project and schema
- Inspect the exact Neon project and create/use a dedicated development branch.
- Enable Neon Auth on that branch and record its Auth URL; do not commit secrets.
- Create a Neon-specific migration set. Keep historical Supabase migrations unchanged.
- Use opaque text IDs for Neon Auth user references; do not assume UUID format.
- Reconcile the SQL migration with one authoritative schema and verify explicit grants, function restrictions, and RLS tests.
- Run `neon/roles/001_create_runtime_role.sql` as the database owner, set the runtime role password securely, and apply `neon/migrations/002_runtime_role_grants.sql` after the baseline schema.
- Never run the app with the schema owner credential.
- Apply migrations only to the isolated development branch after review.

### Phase 2 — authentication and authorization vertical slice
- Add the current Neon Auth SDK and Next.js server/client integration.
- Replace the Supabase proxy/session refresh behavior with Neon Auth middleware.
- Implement a server-only database client and transaction wrapper that sets verified `app.user_id` using transaction-local scope on the same connection as protected queries.
- Implement profile upsert, organization bootstrap, membership resolution, and a dashboard read.
- Replace arbitrary `limit(1)` membership selection with explicit active-organization selection. Do not silently choose a tenant.
- Test signup, email verification/recovery as configured, login, logout, session expiry, membership revocation, role boundaries, and cross-tenant denial.

### Phase 3 — application data access
- Port obligations, contractors, tenders, audit activity, and reminders to parameterized server-side SQL/repository functions.
- Preserve existing validation and behavior; do not expose direct database access to browser components.
- Keep tender item replacement atomic and validate every selected obligation belongs to the tender pack's organization.
- Make audit writes atomic with protected operations where required.

### Phase 4 — private document storage
- Replace Supabase Storage APIs and policies.
- Preserve the current 4 MiB application limit unless deliberately changed.
- Validate file signatures, MIME, safe object names, tenant ownership, overwrite rules, and download authorization.
- Keep storage private and issue short-lived signed URLs only after server-side authorization.
- Handle orphaned objects and failed database writes safely.

### Phase 5 — cutover readiness
- Update sanitized environment documentation and remove Supabase dependencies only after all active references are ported.
- Run build, lint, typecheck, unit/E2E tests, and live tenant-isolation probes against an isolated Neon branch.
- Verify backup/restore, rollback, and reminder idempotency.
- Cut over production only after explicit approval and successful acceptance tests.

## Security acceptance criteria

- No browser bundle contains a database URL, API key, or privileged storage credential.
- Every tenant-owned read/write checks a verified session and current organization membership on the server.
- Cross-tenant access tests fail closed for CRUD, documents, tender packs, audit events, and reminders.
- Runtime role is not table owner and has no `BYPASSRLS`; public/anonymous grants are absent unless specifically required.
- RLS identity is transaction-local and cannot leak across pooled requests.
- Membership revocation is enforced on the next protected operation.
- Private files cannot be fetched by guessing object keys or changing organization IDs.
- Reminder jobs are safe under retries and concurrent invocations.
- Audit events are written atomically with the protected operation where required.

## Deferred for V1

- Neon AI Gateway
- Neon Realtime
- Neon Functions unless a concrete workload requires them
- AI document extraction and automated compliance interpretation
- Multi-provider identity or self-hosted Better Auth

## Operational safeguards

- No real data migration is required; start with an empty database and fresh user accounts.
- Do not remove Supabase dependencies, alter production environment variables, execute destructive migrations, or deploy the new backend until the isolated Neon branch passes acceptance tests.
- Never paste API keys, database passwords, cookie secrets, or recovery codes into chat or commit them to Git.
