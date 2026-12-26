/** Backoff-Stufen nach Versuch n (1-basiert): 30s, 2m, 10m, 1h, 6h */
const RETRY_DELAYS_MS = [30_000, 120_000, 600_000, 3_600_000, 21_600_000];
export function retryDelayMs(attempt) {
    const base = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length) - 1] ?? RETRY_DELAYS_MS.at(-1);
    const jitter = Math.floor(Math.random() * base * 0.2);
    return base + jitter;
}
export async function enqueueJob(db, job) {
    const { rows } = await db.query(`INSERT INTO mail.jobs (tenant_id, account_id, job_type, payload, priority, run_at, max_attempts)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, now()), COALESCE($7, 5))
     RETURNING id`, [
        job.tenantId,
        job.accountId ?? null,
        job.jobType,
        JSON.stringify(job.payload ?? {}),
        job.priority ?? 100,
        job.runAt ?? null,
        job.maxAttempts ?? null,
    ]);
    return String(rows[0].id);
}
/**
 * Claimt den naechsten faelligen Job. `excludedAccountIds` haelt Accounts
 * heraus, fuer die bereits ein Job dieses Workers laeuft (Account-Mutex).
 */
export async function claimNextJob(pool, workerId, excludedAccountIds = []) {
    const { rows } = await pool.query(`UPDATE mail.jobs
        SET status = 'running', locked_by = $1, locked_at = now(), attempts = attempts + 1
      WHERE id = (
        SELECT id FROM mail.jobs
         WHERE status = 'pending' AND run_at <= now()
           AND (account_id IS NULL OR NOT (account_id = ANY($2::uuid[])))
         ORDER BY priority ASC, run_at ASC
         LIMIT 1
         FOR UPDATE SKIP LOCKED
      )
      RETURNING id, tenant_id, account_id, job_type, payload, status, priority, attempts, max_attempts`, [workerId, excludedAccountIds]);
    if (rows.length === 0)
        return null;
    const row = rows[0];
    return { ...row, id: String(row.id) };
}
export async function completeJob(pool, jobId) {
    await pool.query(`UPDATE mail.jobs SET status = 'done', finished_at = now(), locked_by = NULL, locked_at = NULL WHERE id = $1`, [jobId]);
}
/** Requeue mit Backoff oder Dead-Letter, je nach attempts/max_attempts. */
export async function failJob(pool, job, error) {
    const message = error instanceof Error ? error.message : String(error);
    if (job.attempts >= job.max_attempts) {
        await pool.query(`UPDATE mail.jobs SET status = 'dead', last_error = $2, finished_at = now(), locked_by = NULL, locked_at = NULL WHERE id = $1`, [job.id, message.slice(0, 4000)]);
        return "dead";
    }
    const delay = retryDelayMs(job.attempts);
    await pool.query(`UPDATE mail.jobs
        SET status = 'pending', last_error = $2, run_at = now() + ($3 || ' milliseconds')::interval,
            locked_by = NULL, locked_at = NULL
      WHERE id = $1`, [job.id, message.slice(0, 4000), String(delay)]);
    return "retried";
}
/**
 * Requeued Jobs, die laenger als `staleMinutes` in 'running' haengen
 * (abgestuerzter Worker). Wird periodisch vom Worker aufgerufen.
 */
export async function recoverStuckJobs(pool, staleMinutes = 15) {
    const { rowCount } = await pool.query(`UPDATE mail.jobs
        SET status = 'pending', locked_by = NULL, locked_at = NULL,
            last_error = COALESCE(last_error, '') || ' [recovered: stuck >' || $1 || 'min]'
      WHERE status = 'running' AND locked_at < now() - ($1 || ' minutes')::interval`, [String(staleMinutes)]);
    return rowCount ?? 0;
}
/**
 * LISTEN mail_jobs auf dedizierter Verbindung; `onWake` wird bei jeder
 * Notification aufgerufen. Reconnect mit Backoff bei Verbindungsverlust.
 */
export async function listenForJobs(pool, onWake, onError) {
    let stopped = false;
    let client = null;
    async function connect() {
        while (!stopped) {
            try {
                client = await pool.connect();
                client.on("notification", () => onWake());
                client.on("error", (err) => {
                    onError(err);
                    client?.release();
                    client = null;
                    if (!stopped)
                        setTimeout(connect, 5_000);
                });
                await client.query("LISTEN mail_jobs");
                return;
            }
            catch (err) {
                onError(err instanceof Error ? err : new Error(String(err)));
                await new Promise((resolve) => setTimeout(resolve, 5_000));
            }
        }
    }
    await connect();
    return async () => {
        stopped = true;
        if (client) {
            await client.query("UNLISTEN mail_jobs").catch(() => undefined);
            client.release();
            client = null;
        }
    };
}
//# sourceMappingURL=queue.js.map