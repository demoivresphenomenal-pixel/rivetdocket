import "server-only";

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "@neondatabase/serverless";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not configured. Set it to the restricted Neon runtime role connection string.");
}

const globalForNeon = globalThis as typeof globalThis & { rivetDocketPool?: Pool };

export const pool = globalForNeon.rivetDocketPool ?? new Pool({
  connectionString,
  max: 5,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 10_000,
});

if (process.env.NODE_ENV !== "production") globalForNeon.rivetDocketPool = pool;

export type DbClient = Pick<PoolClient, "query">;
export type DbResult<Row extends QueryResultRow = QueryResultRow> = QueryResult<Row>;

/** Run a callback with verified identity scoped to this transaction/connection only. */
export async function withUserTransaction<T>(
  userId: string,
  callback: (client: DbClient) => Promise<T>,
): Promise<T> {
  if (!userId || userId.length > 255) throw new Error("Invalid authenticated user identity.");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
