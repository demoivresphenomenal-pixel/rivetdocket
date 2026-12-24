# RivetDocket Supabase Usage Inventory

Branch: `neon-migration-v1`
Baseline inspected: `main`
Purpose: implementation inventory for the Neon migration. This is not a statement that the migration is complete.

## 1. Supabase-coupled application surfaces

| Area | Current files | Supabase coupling | Required replacement |
|---|---|---|---|
| Server client | `src/lib/supabase/server.ts` | SSR cookie client | Neon Auth server session + server-only PostgreSQL access layer |
| Browser client | `src/lib/supabase/client.ts` | Browser Supabase client | Remove direct browser DB access; browser calls server actions/routes |
| Request proxy | `proxy.ts` | Supabase claim refresh | Neon Auth middleware/session integration, with authorization in each server operation |
| Sign-in/up/recovery | `src/app/auth/actions.ts` | Supabase Auth methods | Neon Auth API and supported email verification/recovery flow |
| Email callback | `src/app/auth/callback/route.ts` | Supabase PKCE code exchange | Neon Auth handler/callback flow; confirm exact configured provider flow |
| Organization bootstrap | `src/app/onboarding/actions.ts` | Auth user + RPC + PostgREST update | Verified session + one PostgreSQL transaction |
| Documents | `src/app/documents/actions.ts` | PostgREST queries + Supabase Storage | Server authorization + S3-compatible private object storage + Postgres metadata |
| Obligations | `src/app/obligations/actions.ts` | PostgREST CRUD | Server-only SQL repository functions |
| Tender packs | `src/app/tenders/actions.ts` | PostgREST CRUD + RPC | Server-only SQL; transactional tender-item replacement |
| Dashboard | `src/app/dashboard/page.tsx` | Auth + PostgREST queries | Session + tenant-scoped repository reads |
| Register | `src/app/obligations/page.tsx` | PostgREST search/filter | Parameterized SQL repository reads |
| Documents page | `src/app/documents/page.tsx` | Auth + PostgREST + Storage metadata | Tenant-scoped SQL + private storage |
| Tender pages | `src/app/tenders/page.tsx`, `src/app/tenders/[id]/page.tsx` | Auth + PostgREST | Tenant-scoped SQL repository |
| Reminders cron | `src/app/api/cron/reminders/route.ts` | Supabase service-role client | Dedicated server-only DB role, idempotent SQL and Resend |
| Activity/reminder pages | `src/app/activity/page.tsx`, `src/app/reminders/page.tsx` | Expected DB reads; verify full source during implementation | Tenant-scoped SQL repository |
| Tenant probe | `scripts/tenant-isolation-probe.mjs` | Existing Supabase assumptions likely | Rewrite for Neon roles/RLS and actual session context |

## 2. Database objects that must be preserved or redesigned

Existing Supabase migrations define or reference:

- Enums: `member_role`, `obligation_status`, `obligation_kind`, `tender_status`.
- Core tables: `organizations`, `profiles`, `organization_members`, `contractors`, `obligations`, `documents`, `tender_packs`, `tender_pack_items`, `audit_events`.
- Reminder delivery table: `reminder_deliveries`.
- Functions: `is_org_member`, `has_org_role`, `touch_updated_at`, `create_organization`, `replace_tender_pack_items`.
- Supabase-specific objects: `auth.users`, `auth.uid()`, `authenticated` role, `storage.buckets`, `storage.objects`, and Storage policies.

Neon migration must not blindly replay these files. Build a separate Neon SQL migration set and retain the original Supabase migrations as historical source material.

## 3. Critical authorization and correctness findings

### A. Current UI/application assumes one organization in several paths

Several queries use `limit(1).maybeSingle()` or `limit(1)` to select a user's membership without an explicit active-organization selection. Dashboard also selects one membership. This is not a safe multi-tenant workspace-selection model if a user belongs to multiple organizations.

Before porting, introduce an explicit active organization selection (server-validated against membership), or formally constrain V1 to one organization per user and enforce that constraint in the database. Do not silently select an arbitrary tenant.

### B. Server-side authorization is mandatory

PostgREST previously applied Supabase RLS using the user's JWT. A privileged Neon server connection does not inherit that identity. Each server action and query must:
1. Obtain a verified session from Neon Auth.
2. Resolve and validate the active organization membership and role.
3. Execute SQL under a transaction-scoped user context if RLS is retained.
4. Never accept a user ID or organization ID from form data as proof of authorization.

### C. Existing document path checks are useful but provider-specific

The current upload action checks MIME, file signatures, a 4 MiB application limit, organization membership, and role before upload. Keep those checks. The historical SQL schema permits up to 20 MiB; align DB and UI constraints deliberately rather than accidentally. The current download action scopes metadata by organization and issues a 60-second signed URL; preserve this authorization sequence with the replacement storage provider.

### D. Reminder cron needs reliability work during port

The current cron uses a service-role client, sends email, and then inserts delivery rows. Review atomicity/idempotency and duplicate-send races when porting. Add a unique delivery key or a claim/lease mechanism so overlapping cron invocations cannot send duplicates. Never use an end-user session for the cron worker.

### E. Tender item replacement must remain atomic

The current app calls `replace_tender_pack_items`. Port this behavior as a transaction: validate pack ownership, validate every selected obligation belongs to the same organization, replace all selected rows, and write the audit event in the same transaction.

## 4. Proposed implementation order

1. Complete repository-wide Supabase usage search and baseline checks.
2. Verify Neon Auth project endpoint, package version, server/browser API and session semantics.
3. Build a server-only Neon PostgreSQL adapter with explicit transaction API.
4. Add a Neon-native schema and least-privilege roles.
5. Implement session-to-user context and tenant-scoped repository primitives.
6. Port organization bootstrap and tenant selection.
7. Port obligations and tender operations.
8. Port private file storage.
9. Port reminders, audit activity and cron.
10. Replace login/register/recovery UI integration and remove Supabase packages only after all references are gone.
11. Run build, lint, typecheck, E2E and live cross-tenant probes against an isolated Neon branch.

## 5. Do not cut over until

- All Supabase imports and runtime calls have been removed from the active application path.
- Every server action and route has an explicit session and tenant authorization check.
- A user with two organizations cannot cross-read or cross-write either tenant.
- Membership revocation is enforced immediately for subsequent operations.
- Storage upload/download is private and tenant-scoped.
- Reminder retries are idempotent.
- The complete acceptance suite passes on an isolated Neon branch.
