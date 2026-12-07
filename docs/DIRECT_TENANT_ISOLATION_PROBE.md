# Direct Tenant-Isolation Probe

This probe sends requests directly to Supabase using each synthetic user's access token. It does not use the RivetDocket UI or application server.

## Safety and scope

- Run only against an isolated development Supabase project.
- Create two unrelated synthetic organisations and one user in each.
- Create one synthetic obligation, document metadata row, tender pack and private evidence object per organisation.
- Do not use production data, real contractor documents or real personal information.
- The probe is read-only: it attempts cross-tenant reads and storage downloads only.
- It does **not** prove write denial, API route authorisation, RPC safety, membership revocation or complete security. Those require additional controlled tests.

## Fixture preparation

Create Alpha and Beta independently. Each user must have active membership only in their own organisation. Upload one harmless synthetic PDF into the private evidence bucket for each organisation.

Record the following IDs and object paths from the development database/storage dashboard:

- Alpha/Beta user access tokens (normal signed-in access tokens, not service-role keys)
- Alpha/Beta obligation IDs
- Alpha/Beta document metadata IDs
- Alpha/Beta tender pack IDs
- Private bucket name and each organisation's object path

The bucket name and table names in the script must match the actual deployed schema. The current probe assumes the tables `obligations`, `documents`, and `tender_packs`.

## Run

Use a local terminal with project dependencies installed. Supply values through the shell environment or a local ignored env file. Never commit tokens or paste them into chat.

```bash
export SUPABASE_URL="https://YOUR-DEV-PROJECT.supabase.co"
export SUPABASE_ANON_KEY="YOUR-DEV-ANON-KEY"
export ALPHA_ACCESS_TOKEN="ALPHA_USER_ACCESS_TOKEN"
export BETA_ACCESS_TOKEN="BETA_USER_ACCESS_TOKEN"
export ALPHA_OBLIGATION_ID="UUID"
export BETA_OBLIGATION_ID="UUID"
export ALPHA_DOCUMENT_ID="UUID"
export BETA_DOCUMENT_ID="UUID"
export ALPHA_TENDER_PACK_ID="UUID"
export BETA_TENDER_PACK_ID="UUID"
export EVIDENCE_BUCKET="YOUR_PRIVATE_BUCKET"
export ALPHA_EVIDENCE_OBJECT="alpha/path/to/synthetic.pdf"
export BETA_EVIDENCE_OBJECT="beta/path/to/synthetic.pdf"

npm run test:tenant-isolation
```

## Expected result

The probe must resolve two distinct authenticated user IDs. Alpha must receive zero rows for Beta's obligation, document and tender pack IDs; Beta must receive zero rows for Alpha's corresponding IDs. Each cross-tenant storage download must fail.

Any foreign row or file returned is a critical tenant-isolation failure. A SQL error caused by a missing table, incorrect bucket or invalid fixture is **BLOCKED**, not PASS.

## Evidence record

Save the console output, candidate commit SHA, Supabase project reference (not credentials), fixture ownership map and test date. A PASS from this read-only probe is evidence for cross-tenant read isolation only.

## Remaining proof obligations

Before the security gate can pass, separately test:

1. Cross-tenant insert/update/delete attempts against every tenant-owned table using normal authenticated tokens and disposable fixtures.
2. Every API route with Alpha's token and Beta's resource IDs, and vice versa.
3. Tender-pack RPCs with foreign pack and requirement IDs.
4. Signed URL issuance and object listing for foreign storage paths.
5. Membership revocation while the user still holds an otherwise valid JWT.
6. Read-only and member roles attempting privileged mutations.
7. Audit events and logs for unauthorised access attempts and absence of secrets.

Run write-denial probes only with disposable fixtures in a development project. Restore or delete fixtures after the test and verify the foreign organisation's records remain unchanged.
