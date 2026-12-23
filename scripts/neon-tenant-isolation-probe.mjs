/**
 * Read-only RLS isolation probe for a Neon development branch.
 * Use synthetic Alpha/Beta tenants and the dedicated non-owner runtime DATABASE_URL.
 * This probe sets transaction-local identities to simulate the trusted server layer.
 */
import assert from "node:assert/strict";
import { Pool } from "@neondatabase/serverless";

const required = [
  "DATABASE_URL",
  "NEON_ALPHA_USER_ID",
  "NEON_BETA_USER_ID",
  "NEON_ALPHA_ORG_ID",
  "NEON_BETA_ORG_ID",
  "NEON_ALPHA_OBLIGATION_ID",
  "NEON_BETA_OBLIGATION_ID",
];
const missing = required.filter((key) => !process.env[key]);
assert.equal(missing.length, 0, `Missing environment variables: ${missing.join(", ")}`);
assert.notEqual(process.env.NEON_ALPHA_USER_ID, process.env.NEON_BETA_USER_ID);
assert.notEqual(process.env.NEON_ALPHA_ORG_ID, process.env.NEON_BETA_ORG_ID);

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });

async function withIdentity(userId, fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    const value = await fn(client);
    await client.query("ROLLBACK");
    return value;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

try {
  const roleCheck = await pool.query(`
    SELECT r.rolname, r.rolsuper, r.rolbypassrls,
           EXISTS (
             SELECT 1 FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public'
               AND c.relname IN ('organizations','organization_members','obligations')
               AND c.relowner = r.oid
           ) AS owns_protected_table
    FROM pg_roles r WHERE r.rolname = current_user
  `);
  const role = roleCheck.rows[0];
  assert.ok(role, "Could not identify connected database role");
  assert.equal(role.rolsuper, false, "Runtime role must not be superuser");
  assert.equal(role.rolbypassrls, false, "Runtime role must not have BYPASSRLS");
  assert.equal(role.owns_protected_table, false, "Runtime role must not own protected tables");

  const rlsCheck = await pool.query(`
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('organizations','organization_members','obligations')
  `);
  for (const table of ["organizations", "organization_members", "obligations"]) {
    const row = rlsCheck.rows.find((item) => item.relname === table);
    assert.ok(row?.relrowsecurity, `RLS is not enabled on public.${table}`);
  }

  const alphaOrg = await withIdentity(process.env.NEON_ALPHA_USER_ID, async (client) =>
    client.query("SELECT id FROM public.organizations WHERE id = $1", [process.env.NEON_ALPHA_ORG_ID]));
  assert.equal(alphaOrg.rows.length, 1, "Alpha cannot read its own organization");

  const betaOrgFromAlpha = await withIdentity(process.env.NEON_ALPHA_USER_ID, async (client) =>
    client.query("SELECT id FROM public.organizations WHERE id = $1", [process.env.NEON_BETA_ORG_ID]));
  assert.equal(betaOrgFromAlpha.rows.length, 0, "Alpha read a Beta organization");

  const alphaObligation = await withIdentity(process.env.NEON_ALPHA_USER_ID, async (client) =>
    client.query("SELECT id FROM public.obligations WHERE id = $1", [process.env.NEON_ALPHA_OBLIGATION_ID]));
  assert.equal(alphaObligation.rows.length, 1, "Alpha cannot read its own obligation");

  const betaObligationFromAlpha = await withIdentity(process.env.NEON_ALPHA_USER_ID, async (client) =>
    client.query("SELECT id FROM public.obligations WHERE id = $1", [process.env.NEON_BETA_OBLIGATION_ID]));
  assert.equal(betaObligationFromAlpha.rows.length, 0, "Alpha read a Beta obligation");

  const betaObligation = await withIdentity(process.env.NEON_BETA_USER_ID, async (client) =>
    client.query("SELECT id FROM public.obligations WHERE id = $1", [process.env.NEON_BETA_OBLIGATION_ID]));
  assert.equal(betaObligation.rows.length, 1, "Beta cannot read its own obligation");

  const alphaObligationFromBeta = await withIdentity(process.env.NEON_BETA_USER_ID, async (client) =>
    client.query("SELECT id FROM public.obligations WHERE id = $1", [process.env.NEON_ALPHA_OBLIGATION_ID]));
  assert.equal(alphaObligationFromBeta.rows.length, 0, "Beta read an Alpha obligation");

  console.log("PASS: runtime role is non-owner, non-superuser, and has no BYPASSRLS.");
  console.log("PASS: RLS is enabled on organizations, memberships, and obligations.");
  console.log("PASS: Alpha and Beta can read their own fixture rows but not each other's.");
  console.log("LIMIT: this is a read-isolation probe; write denial, document storage, route authorization, and membership revocation need separate tests.");
} finally {
  await pool.end();
}
