import { loadConfig } from "./config.js";
import { closePool, getPool } from "./db/pool.js";
import { claimNextJob, completeJob, failJob, listenForJobs, recoverStuckJobs } from "./queue/queue.js";
import { JOB_HANDLERS, type HandlerContext } from "./worker/handlers.js";
import { createSerializedLoop } from "./worker/serialized-loop.js";
import {
  failFileSuggestRun,
  fileSuggestDeadLetterAction,
  markFileSuggestJobFailed,
} from "./ai/file-suggest-jobs.js";

/**
 * easyerp-mail-worker: reiner Queue-Consumer.
 * - LISTEN mail_jobs + 15s-Poll-Fallback
 * - Account-Mutex: max. 1 Job pro Account gleichzeitig
 * - globale Concurrency aus MAIL_WORKER_CONCURRENCY (Default 4)
 * - Stuck-Job-Recovery alle 5 Minuten
 */

const POLL_INTERVAL_MS = 15_000;
const RECOVERY_INTERVAL_MS = 300_000;

async function main() {
  const config = loadConfig();
  const pool = getPool(config.databaseUrl);
  const ctx: HandlerContext = { pool, config };
  const workerId = `mail-worker-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

  const activeAccounts = new Set<string>();
  let activeJobs = 0;
  let stopped = false;

  console.log(`[worker] ${workerId} starting (concurrency=${config.workerConcurrency})`);

  async function runJob(): Promise<boolean> {
    if (activeJobs >= config.workerConcurrency) return false;

    const job = await claimNextJob(pool, workerId, [...activeAccounts]);
    if (!job) return false;

    const handler = JOB_HANDLERS[job.job_type];
    activeJobs += 1;
    if (job.account_id) activeAccounts.add(job.account_id);

    void (async () => {
      try {
        if (!handler) {
          throw new Error(`unknown job_type: ${job.job_type}`);
        }
        await handler(ctx, job);
        await completeJob(pool, job.id);
        console.log(`[worker] done ${job.job_type}#${job.id}`);
      } catch (error) {
        const outcome = await failJob(pool, job, error).catch(() => "retried" as const);
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[worker] ${outcome} ${job.job_type}#${job.id}: ${message}`);
        const deadLetter = fileSuggestDeadLetterAction(job.job_type, outcome);
        if (deadLetter === "count_failed") {
          await markFileSuggestJobFailed(ctx, job).catch((markError) => {
            console.error(`[worker] mark file suggest failed ${job.id}: ${String(markError)}`);
          });
        } else if (deadLetter === "fail_run") {
          await failFileSuggestRun(ctx, job).catch((markError) => {
            console.error(`[worker] fail file suggest run ${job.id}: ${String(markError)}`);
          });
        }
      } finally {
        activeJobs -= 1;
        if (job.account_id) activeAccounts.delete(job.account_id);
        drain.schedule();
      }
    })();

    return true;
  }

  const drain = createSerializedLoop(runJob);

  const stopListening = await listenForJobs(
    pool,
    () => drain.schedule(),
    (err) => console.error(`[worker] listen error: ${err.message}`),
  );

  const pollTimer = setInterval(() => drain.schedule(), POLL_INTERVAL_MS);
  const recoveryTimer = setInterval(() => {
    void recoverStuckJobs(pool).then((count) => {
      if (count > 0) console.warn(`[worker] recovered ${count} stuck job(s)`);
    });
  }, RECOVERY_INTERVAL_MS);

  drain.schedule();

  async function shutdown(signal: string) {
    console.log(`[worker] ${signal} received, shutting down…`);
    stopped = true;
    clearInterval(pollTimer);
    clearInterval(recoveryTimer);
    await stopListening();
    // laufenden Jobs bis zu 30s Zeit geben
    const deadline = Date.now() + 30_000;
    while (activeJobs > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await closePool();
    process.exit(0);
  }

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error) => {
  console.error("[worker] fatal:", error);
  process.exit(1);
});
