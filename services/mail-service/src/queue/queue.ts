import type pg from "pg";

import { ProviderError } from "../providers/provider.js";

/**
 * PG-basierte Job-Queue (mail.jobs): FOR UPDATE SKIP LOCKED zum Claimen,
 * LISTEN/NOTIFY als Wakeup, exponentieller Backoff mit Jitter, Dead-Letter
 * nach max_attempts. Claiming ist mandantenuebergreifend (Rolle mail_service);
 * die eigentliche Arbeit laeuft danach tenant-scoped via withTenant().
 */

export type MailJob = {
  id: string;
  tenant_id: string;
  account_id: string | null;
  job_type: string;
  payload: Record<string, unknown>;
  status: string;
  priority: number;
  attempts: number;
  max_attempts: number;
};

/** Backoff-Stufen nach Versuch n (1-basiert): 30s, 2m, 10m, 1h, 6h */
const RETRY_DELAYS_MS = [30_000, 120_000, 600_000, 3_600_000, 21_600_000];

export function retryDelayMs(attempt: number): number {
  const base = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length) - 1] ?? RETRY_DELAYS_MS.at(-1)!;
  const jitter = Math.floor(Math.random() * base * 0.2);
  return base + jitter;
}

export async function enqueueJob(
  db: pg.Pool | pg.PoolClient,
  job: {
    tenantId: string;
    accountId?: string | null;
    jobType: string;
    payload?: Record<string, unknown>;
    priority?: number;
    runAt?: Date;
    maxAttempts?: number;
  },
): Promise<string> {
  const { rows } = await db.query(
    `INSERT INTO mail.jobs (tenant_id, account_id, job_type, payload, priority, run_at, max_attempts)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, now()), COALESCE($7, 5))
     RETURNING id`,
    [
      job.tenantId,
      job.accountId ?? null,
      job.jobType,
      JSON.stringify(job.payload ?? {}),
      job.priority ?? 100,
      job.runAt ?? null,
      job.maxAttempts ?? null,
    ],
  );
  return String(rows[0].id);
}

/**
 * Claimt den naechsten faelligen Job. `excludedAccountIds` haelt Accounts
 * heraus, fuer die bereits ein Job dieses Workers laeuft (Account-Mutex).
 */
export async function claimNextJob(
  pool: pg.Pool,
  workerId: string,
  excludedAccountIds: string[] = [],
): Promise<MailJob | null> {
  const { rows } = await pool.query(
    `UPDATE mail.jobs
        SET status = 'running', locked_by = $1, locked_at = now(), attempts = attempts + 1
      WHERE id = (
        SELECT id FROM mail.jobs
         WHERE status = 'pending' AND run_at <= now()
           AND (account_id IS NULL OR NOT (account_id = ANY($2::uuid[])))
         ORDER BY priority ASC, run_at ASC
         LIMIT 1
         FOR UPDATE SKIP LOCKED
      )
      RETURNING id, tenant_id, account_id, job_type, payload, status, priority, attempts, max_attempts`,
    [workerId, excludedAccountIds],
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  return { ...row, id: String(row.id) } as MailJob;
}

export async function completeJob(pool: pg.Pool, jobId: string): Promise<void> {
  await pool.query(
    `UPDATE mail.jobs SET status = 'done', finished_at = now(), locked_by = NULL, locked_at = NULL WHERE id = $1`,
    [jobId],
  );
}

/**
 * Ein Versand, den das Postfach endgültig ablehnt, wird nicht wiederholt: sonst ginge die Mail
 * womöglich Stunden später doch noch raus, nachdem der Nutzer sie längst anders verschickt hat.
 */
export function isPermanentSendFailure(job: Pick<MailJob, "job_type">, error: unknown): boolean {
  return (job.job_type === "message.send" || job.job_type === "message.save_draft") && error instanceof ProviderError && !error.retryable;
}

/** Requeue mit Backoff oder Dead-Letter, je nach attempts/max_attempts. */
export async function failJob(pool: pg.Pool, job: MailJob, error: unknown): Promise<"retried" | "dead"> {
  const message = error instanceof Error ? error.message : String(error);
  if (job.attempts >= job.max_attempts || isPermanentSendFailure(job, error)) {
    await pool.query(
      `UPDATE mail.jobs SET status = 'dead', last_error = $2, finished_at = now(), locked_by = NULL, locked_at = NULL WHERE id = $1`,
      [job.id, message.slice(0, 4000)],
    );
    return "dead";
  }
  const delay = retryDelayMs(job.attempts);
  await pool.query(
    `UPDATE mail.jobs
        SET status = 'pending', last_error = $2, run_at = now() + ($3 || ' milliseconds')::interval,
            locked_by = NULL, locked_at = NULL
      WHERE id = $1`,
    [job.id, message.slice(0, 4000), String(delay)],
  );
  return "retried";
}

/**
 * Requeued Jobs, die laenger als `staleMinutes` in 'running' haengen
 * (abgestuerzter Worker). Wird periodisch vom Worker aufgerufen.
 */
export async function recoverStuckJobs(pool: pg.Pool, staleMinutes = 15): Promise<number> {
  const { rowCount } = await pool.query(
    `UPDATE mail.jobs
        SET status = 'pending', locked_by = NULL, locked_at = NULL,
            last_error = COALESCE(last_error, '') || ' [recovered: stuck >' || $1 || 'min]'
      WHERE status = 'running' AND locked_at < now() - ($1 || ' minutes')::interval`,
    [String(staleMinutes)],
  );
  return rowCount ?? 0;
}

/**
 * LISTEN mail_jobs auf dedizierter Verbindung; `onWake` wird bei jeder
 * Notification aufgerufen. Reconnect mit Backoff bei Verbindungsverlust.
 */
export async function listenForJobs(
  pool: pg.Pool,
  onWake: () => void,
  onError: (err: Error) => void,
): Promise<() => Promise<void>> {
  let stopped = false;
  let client: pg.PoolClient | null = null;

  async function connect() {
    while (!stopped) {
      try {
        client = await pool.connect();
        client.on("notification", () => onWake());
        client.on("error", (err) => {
          onError(err);
          client?.release();
          client = null;
          if (!stopped) setTimeout(connect, 5_000);
        });
        await client.query("LISTEN mail_jobs");
        return;
      } catch (err) {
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
