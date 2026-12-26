import pg from "pg";

/**
 * DB-Zugriff des Mail-Service. Rolle `mail_service` hat Grants ausschliesslich
 * auf Schema `mail`; RLS erzwingt Mandantentrennung ueber den GUC
 * `mail.tenant_id`, der pro Transaktion mit SET LOCAL gesetzt wird.
 */

let pool: pg.Pool | null = null;

export function getPool(databaseUrl: string): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return pool;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Fuehrt `fn` in einer Transaktion mit gesetztem Tenant-Kontext aus.
 * Alle RLS-Policies im mail-Schema greifen damit fuer genau diesen Mandanten.
 */
export async function withTenant<T>(
  poolRef: pg.Pool,
  tenantId: string,
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await poolRef.connect();
  try {
    await client.query("BEGIN");
    // set_config statt String-Interpolation (SQL-Injection-sicher)
    await client.query("SELECT set_config('mail.tenant_id', $1, true)", [tenantId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Isoliert Nebenwirkungen (z. B. Glocken-INSERT in public.*), damit ein
 * SQL-Fehler nicht die aeussere Sync-Transaktion abbricht.
 */
export async function runInSavepoint<T>(
  client: pg.PoolClient,
  name: string,
  fn: () => Promise<T>,
): Promise<T | undefined> {
  const ident = name.replace(/[^a-zA-Z0-9_]/g, "_") || "sp";
  await client.query(`SAVEPOINT ${ident}`);
  try {
    const result = await fn();
    await client.query(`RELEASE SAVEPOINT ${ident}`);
    return result;
  } catch {
    await client.query(`ROLLBACK TO SAVEPOINT ${ident}`).catch(() => undefined);
    return undefined;
  }
}
