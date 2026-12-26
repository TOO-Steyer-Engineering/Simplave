import { loadConfig } from "./config.js";
import { closePool, getPool } from "./db/pool.js";
import { claimNextJob, completeJob, failJob, listenForJobs, recoverStuckJobs } from "./queue/queue.js";
import { JOB_HANDLERS } from "./worker/handlers.js";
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
    const ctx = { pool, config };
    const workerId = `mail-worker-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    const activeAccounts = new Set();
    let activeJobs = 0;
    let wakeRequested = false;
    let stopped = false;
    console.log(`[worker] ${workerId} starting (concurrency=${config.workerConcurrency})`);
    async function runJob() {
        if (activeJobs >= config.workerConcurrency)
            return false;
        const job = await claimNextJob(pool, workerId, [...activeAccounts]);
        if (!job)
            return false;
        const handler = JOB_HANDLERS[job.job_type];
        activeJobs += 1;
        if (job.account_id)
            activeAccounts.add(job.account_id);
        void (async () => {
            try {
                if (!handler) {
                    throw new Error(`unknown job_type: ${job.job_type}`);
                }
                await handler(ctx, job);
                await completeJob(pool, job.id);
                console.log(`[worker] done ${job.job_type}#${job.id}`);
            }
            catch (error) {
                const outcome = await failJob(pool, job, error).catch(() => "retried");
                const message = error instanceof Error ? error.message : String(error);
                console.error(`[worker] ${outcome} ${job.job_type}#${job.id}: ${message}`);
            }
            finally {
                activeJobs -= 1;
                if (job.account_id)
                    activeAccounts.delete(job.account_id);
                scheduleDrain();
            }
        })();
        return true;
    }
    async function drainQueue() {
        if (stopped)
            return;
        wakeRequested = false;
        // solange Slots frei sind und Jobs anstehen, weiterclaimen
        while (await runJob()) {
            /* claim next */
        }
        if (wakeRequested)
            void drainQueue();
    }
    function scheduleDrain() {
        wakeRequested = true;
        void drainQueue();
    }
    const stopListening = await listenForJobs(pool, () => scheduleDrain(), (err) => console.error(`[worker] listen error: ${err.message}`));
    const pollTimer = setInterval(scheduleDrain, POLL_INTERVAL_MS);
    const recoveryTimer = setInterval(() => {
        void recoverStuckJobs(pool).then((count) => {
            if (count > 0)
                console.warn(`[worker] recovered ${count} stuck job(s)`);
        });
    }, RECOVERY_INTERVAL_MS);
    scheduleDrain();
    async function shutdown(signal) {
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
//# sourceMappingURL=worker.js.map