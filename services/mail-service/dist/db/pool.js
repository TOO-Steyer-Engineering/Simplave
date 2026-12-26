import pg from "pg";
/**
 * DB-Zugriff des Mail-Service. Rolle `mail_service` hat Grants ausschliesslich
 * auf Schema `mail`; RLS erzwingt Mandantentrennung ueber den GUC
 * `mail.tenant_id`, der pro Transaktion mit SET LOCAL gesetzt wird.
 */
let pool = null;
export function getPool(databaseUrl) {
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
export async function withTenant(poolRef, tenantId, fn) {
    const client = await poolRef.connect();
    try {
        await client.query("BEGIN");
        // set_config statt String-Interpolation (SQL-Injection-sicher)
        await client.query("SELECT set_config('mail.tenant_id', $1, true)", [tenantId]);
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
    }
    catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
    }
    finally {
        client.release();
    }
}
//# sourceMappingURL=pool.js.map