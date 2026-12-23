import "server-only";

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "@neondatabase/serverless";

const globalForNeon = globalThis as typeof globalThis & { rivetDocketPool?: Pool };

function getPool(): Pool {
  if (globalForNeon.rivetDocketPool) return globalForNeon.rivetDocketPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Set it to the restricted Neon runtime role connection string.");
  }
  const instance = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });
  if (process.env.NODE_ENV !== "production") globalForNeon.rivetDocketPool = instance;
  return instance;
}

export type DbClient = Pick<PoolClient, "query">;
export type DbResult<Row extends QueryResultRow = QueryResultRow> = QueryResult<Row>;

/** Run a callback with verified identity scoped to this transaction/connection only. */
export async function withUserTransaction<T>(
  userId: string,
  callback: (client: DbClient) => Promise<T>,
): Promise<T> {
  if (!userId || userId.length > 255) throw new Error("Invalid authenticated user identity.");

  const client = await getPool().connect();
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
