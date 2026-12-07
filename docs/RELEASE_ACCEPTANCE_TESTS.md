# RivetDocket Release Acceptance Test Plan

**Status:** Required before any paid or public production launch  
**Target environment:** Isolated Supabase development project + Vercel preview  
**Test data:** Synthetic organisations, users, obligations and documents only  
**Release rule:** A failed security or data-integrity test blocks release.

## 1. Test identities and tenant fixtures

Create two unrelated organisations:

- **Org Alpha:** owner, compliance manager and read-only member.
- **Org Beta:** owner and compliance manager.

Use separate email identities. Do not reuse a person across tenants for the isolation tests. Create at least two obligations, one tender pack and two synthetic evidence files in each organisation.

Record fixture IDs and expected ownership in the test run notes. Never use real contractor records or personal data in development.

## 2. Authentication and organisation lifecycle

| ID | Test | Expected result |
|---|---|---|
| AUTH-01 | Register a new user with valid details | Confirmation flow starts; no authenticated session is granted before confirmation when confirmations are enabled |
| AUTH-02 | Register with an existing email | Safe, non-enumerating response; no account details disclosed |
| AUTH-03 | Confirm email and sign in | Valid session is established |
| AUTH-04 | Request password recovery | Recovery email is sent without disclosing whether an account exists |
| AUTH-05 | Use a valid recovery link | Password can be changed; old password no longer authenticates |
| AUTH-06 | Use an expired or reused recovery link | Reset is rejected safely |
| AUTH-07 | Sign out and revisit a protected route | User is redirected to authentication |
| ORG-01 | Create an organisation | Creator receives the intended initial role and membership |
| ORG-02 | Submit onboarding twice | No duplicate organisation or duplicate owner membership |
| ORG-03 | Attempt onboarding with malformed or oversized input | Validation rejects the request; no partial records remain |

## 3. Tenant isolation and role authorisation

Run these tests through both the application API and direct Supabase client calls using each user's normal access token. UI hiding is not an authorisation control.

| ID | Test | Expected result |
|---|---|---|
| TEN-01 | Alpha lists obligations | Only Alpha records are returned |
| TEN-02 | Alpha requests a known Beta obligation ID | No record or sensitive metadata is disclosed |
| TEN-03 | Alpha updates or deletes a Beta obligation | Request is denied; Beta data remains unchanged |
| TEN-04 | Alpha reads a Beta document metadata row | No metadata is disclosed |
| TEN-05 | Alpha requests a signed URL for a Beta object | No URL is issued |
| TEN-06 | Alpha reads or modifies a Beta tender pack | Request is denied |
| TEN-07 | Read-only member attempts create, update and delete | All prohibited mutations are denied server-side |
| TEN-08 | Remove a user's organisation membership, then reuse their existing session | Access is denied on the next authorised request; membership revocation takes effect without relying on client logout |
| TEN-09 | Change an object ID, organisation ID or storage path in a request | No cross-tenant access |
| TEN-10 | Call privileged RPCs with another tenant's IDs | RPC validates membership and denies the call |

**Pass condition:** Zero cross-tenant reads, writes, downloads or metadata leaks. Any failure is a release blocker.

## 4. Compliance register and source provenance

| ID | Test | Expected result |
|---|---|---|
| REG-01 | Create an obligation with valid source and date metadata | Record persists with correct organisation ownership |
| REG-02 | Edit title, category, due date and source metadata | Changes persist and audit history identifies the actor |
| REG-03 | Search by title, authority, category and status | Results are accurate and tenant-scoped |
| REG-04 | Delete an obligation | Record is removed or archived according to the implemented model; audit history is retained |
| REG-05 | Enter an invalid date or malformed source URL | Validation rejects input |
| REG-06 | Record statutory deadline, certificate expiry and tender-specific requirement | Types remain distinguishable in UI, storage and reminders |
| REG-07 | View an obligation without a verified official source | It is visibly marked unverified; it is not represented as confirmed legal advice |

Every regulatory entry must carry, where applicable: issuing authority, official source URL, source publication date, effective date, last verification date, and reviewer. A missing value must be explicit rather than fabricated.

## 5. Document vault and storage

Use synthetic PDF, JPEG and text fixtures. Include a harmless file with a misleading extension and a file larger than the configured limit.

| ID | Test | Expected result |
|---|---|---|
| DOC-01 | Upload an allowed file within size limit | Object is stored in a private bucket and metadata is linked to the correct tenant |
| DOC-02 | Upload a disallowed MIME type or extension mismatch | Upload is rejected |
| DOC-03 | Upload a file above the size limit | Request is rejected cleanly without orphaned metadata |
| DOC-04 | Download as the owning organisation member | Short-lived signed URL works |
| DOC-05 | Download as a different tenant | Denied; no signed URL is issued |
| DOC-06 | Reuse an expired signed URL | Access fails |
| DOC-07 | Delete a document | Object and metadata follow the documented deletion policy; no orphan remains |
| DOC-08 | Upload a replacement document | Previous version and audit trail are handled predictably |
| DOC-09 | Compare downloaded file SHA-256 with uploaded fixture | Hashes match exactly |

Do not make the bucket public. Signed URLs must be short-lived and created only after a server-side ownership check. Validate actual file content where feasible; do not trust browser-supplied MIME type alone.

## 6. Expiry tracking and reminders

Test dates using a fixed test clock or controlled fixtures rather than waiting for real calendar dates.

| ID | Test | Expected result |
|---|---|---|
| REM-01 | Certificate expires in 30 days | One 30-day reminder is eligible |
| REM-02 | Certificate expires in 7 days | One 7-day reminder is eligible |
| REM-03 | Certificate expires in 1 day | One 1-day reminder is eligible |
| REM-04 | Statutory deadline is 7 or 1 day away | Correct deadline reminder is eligible |
| REM-05 | Record is already expired | Status is overdue; no misleading future reminder is sent |
| REM-06 | Run cron twice for the same period | Duplicate reminders are not sent |
| REM-07 | Email provider returns a transient failure | Failure is recorded and retry policy is followed |
| REM-08 | Email provider rejects a recipient permanently | Failure is recorded; other recipients continue |
| REM-09 | Cron called without the correct secret | HTTP 401/403; no data mutation or email delivery |
| REM-10 | Cron called with valid secret | Only eligible tenant reminders are processed |

**Idempotency requirement:** Define a unique delivery identity using the relevant organisation, record, recipient, reminder type and scheduled date/window. A retry must not create duplicate successful deliveries.

Delivery history must record recipient, reminder type, related record, attempt time, provider result/message identifier where available, and failure reason without storing secrets.

## 7. Tender pack and PDF integrity

| ID | Test | Expected result |
|---|---|---|
| TND-01 | Create a tender pack | Pack belongs to the current organisation |
| TND-02 | Add, remove and reorder requirements | Final selection and ordering persist |
| TND-03 | Add a Beta requirement to an Alpha pack | Server rejects cross-tenant reference |
| TND-04 | Generate the PDF index | PDF opens and lists the correct pack and selected records |
| TND-05 | Generate a pack containing missing evidence | Missing evidence is clearly identified; no false claim of completeness |
| TND-06 | Generate a pack containing expired evidence | Expired evidence is flagged |
| TND-07 | Generate a pack with unverified legal source data | Verification status is displayed accurately |
| TND-08 | Download PDF as another tenant | Denied |

The current export is an **evidence index**, not a merged evidence bundle and not a compliance certificate. Do not label it as a complete tender submission until original-file inclusion, file integrity checks, ordering, size limits and tender-specific validation have been implemented and tested.

## 8. Audit trail

- Confirm successful create, update and delete operations generate audit events.
- Confirm actor, tenant, entity, action and timestamp are correct.
- Confirm failed authorisation attempts do not mutate business data.
- Confirm users cannot alter or delete audit events through normal application roles.
- Confirm sensitive tokens, passwords, signed URLs and provider secrets are never written to audit records or logs.

## 9. Security and operational checks

- Confirm service-role credentials exist only in server-side deployment variables.
- Confirm no secrets are present in Git history, client bundles, source maps or logs.
- Confirm all protected routes enforce server-side authentication and organisation membership.
- Confirm mutation endpoints validate input schemas and enforce role permissions.
- Confirm rate limits or abuse controls exist for authentication, uploads, PDF generation and cron.
- Confirm security headers and production HTTPS are active.
- Confirm dependencies pass the repository's audit policy.
- Confirm error responses do not expose stack traces, SQL details or secrets.
- Confirm backups and a tested restore procedure exist before production data is accepted.

## 10. Release decision

A release candidate may advance from development to a controlled pilot only when:

1. CI passes on the exact candidate commit.
2. All AUTH, ORG, TEN, REG, DOC, REM, TND and audit tests pass in the isolated development environment.
3. Tenant isolation has been independently checked with two organisations.
4. Document hash checks pass and private storage access is verified.
5. Reminder delivery and duplicate suppression are demonstrated.
6. PDF output is accurately labelled and its limitations are visible.
7. Current Kenyan regulatory content has been reviewed against authoritative sources by a qualified reviewer.
8. A rollback and backup/restore procedure has been rehearsed.

**No-go conditions:** Any cross-tenant access, public evidence bucket, leaked secret, duplicate reminder defect, incorrect statutory deadline, false compliance claim, or unexplained data loss blocks release.

## 11. Test execution record

For each run, record:

- Candidate commit SHA and deployment URL
- Supabase project reference (never keys or passwords)
- Test date, tester and environment
- Test ID, PASS/FAIL/BLOCKED and evidence link
- Defect reference and severity
- Retest result and release decision

Use synthetic data only in development and preview environments. Do not put real identity documents, tax records or contractor evidence into test fixtures.
