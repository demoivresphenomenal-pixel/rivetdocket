/**
 * Direct Supabase/PostgREST tenant-isolation probe.
 *
 * Run only against an isolated development project populated with synthetic
 * Alpha/Beta fixtures. This script uses each user's real access token and
 * bypasses the application UI. It performs read-only probes.
 *
 * Required environment:
 * SUPABASE_URL, SUPABASE_ANON_KEY,
 * ALPHA_ACCESS_TOKEN, BETA_ACCESS_TOKEN,
 * ALPHA_OBLIGATION_ID, BETA_OBLIGATION_ID,
 * ALPHA_DOCUMENT_ID, BETA_DOCUMENT_ID,
 * ALPHA_TENDER_PACK_ID, BETA_TENDER_PACK_ID,
 * EVIDENCE_BUCKET, ALPHA_EVIDENCE_OBJECT, BETA_EVIDENCE_OBJECT
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const required = [
  "SUPABASE_URL", "SUPABASE_ANON_KEY",
  "ALPHA_ACCESS_TOKEN", "BETA_ACCESS_TOKEN",
  "ALPHA_OBLIGATION_ID", "BETA_OBLIGATION_ID",
  "ALPHA_DOCUMENT_ID", "BETA_DOCUMENT_ID",
  "ALPHA_TENDER_PACK_ID", "BETA_TENDER_PACK_ID",
  "EVIDENCE_BUCKET", "ALPHA_EVIDENCE_OBJECT", "BETA_EVIDENCE_OBJECT",
];
const missing = required.filter((key) => !process.env[key]);
assert.equal(missing.length, 0, `Missing environment variables: ${missing.join(", ")}`);

function clientFor(token) {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

const alpha = clientFor(process.env.ALPHA_ACCESS_TOKEN);
const beta = clientFor(process.env.BETA_ACCESS_TOKEN);

async function verifyIdentity(client, label) {
  const { data, error } = await client.auth.getUser();
  assert.ifError(error);
  assert.ok(data.user?.id, `${label} token did not resolve to a user`);
  return data.user.id;
}

async function assertNoForeignRow(client, table, id, label) {
  const { data, error } = await client.from(table).select("id").eq("id", id);
  assert.ifError(error);
  assert.equal(data.length, 0, `${label}: foreign ${table} row was readable`);
  console.log(`PASS ${label}: cannot read foreign ${table}/${id}`);
}

async function assertNoForeignObject(client, bucket, path, label) {
  const { data, error } = await client.storage.from(bucket).download(path);
  assert.ok(error || !data, `${label}: foreign storage object was downloadable`);
  console.log(`PASS ${label}: cannot download foreign object ${path}`);
}

const alphaUserId = await verifyIdentity(alpha, "Alpha");
const betaUserId = await verifyIdentity(beta, "Beta");
assert.notEqual(alphaUserId, betaUserId, "Alpha and Beta must be distinct users");

for (const [table, id] of [
  ["obligations", process.env.BETA_OBLIGATION_ID],
  ["documents", process.env.BETA_DOCUMENT_ID],
  ["tender_packs", process.env.BETA_TENDER_PACK_ID],
]) {
  await assertNoForeignRow(alpha, table, id, "Alpha -> Beta");
}

for (const [table, id] of [
  ["obligations", process.env.ALPHA_OBLIGATION_ID],
  ["documents", process.env.ALPHA_DOCUMENT_ID],
  ["tender_packs", process.env.ALPHA_TENDER_PACK_ID],
]) {
  await assertNoForeignRow(beta, table, id, "Beta -> Alpha");
}

await assertNoForeignObject(
  alpha,
  process.env.EVIDENCE_BUCKET,
  process.env.BETA_EVIDENCE_OBJECT,
  "Alpha -> Beta",
);
await assertNoForeignObject(
  beta,
  process.env.EVIDENCE_BUCKET,
  process.env.ALPHA_EVIDENCE_OBJECT,
  "Beta -> Alpha",
);

console.log("PASS: direct PostgREST and Storage read-isolation probes completed.");
console.log("LIMIT: this probe does not prove write denial, API route authorisation, RPC safety, or membership-revocation behaviour.");
