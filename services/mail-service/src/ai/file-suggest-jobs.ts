import type pg from "pg";

import type { MailServiceConfig } from "../config.js";
import { withTenant } from "../db/pool.js";
import { enqueueJob, type MailJob } from "../queue/queue.js";

export type FileSuggestJobContext = {
  pool: pg.Pool;
  config: MailServiceConfig;
};

export const FILE_SUGGEST_FETCH_TIMEOUT_MS = 90_000;

export type FileSuggestDeadLetterAction = "none" | "count_failed" | "fail_run";

export function fileSuggestDeadLetterAction(
  jobType: string,
  outcome: "retried" | "dead",
): FileSuggestDeadLetterAction {
  if (outcome !== "dead") return "none";
  if (jobType === "mailbox.file_suggest_run") return "fail_run";
  if (jobType === "message.file_suggest") return "count_failed";
  return "none";
}

/** Interne App-URL fuer LLM-Ablagevorschlaege (Worker → Next.js). */
export function appFileSuggestUrl(): string {
  const base = (
    process.env.EASYERP_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.EASYERP_APP_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/u, "");
  if (!base) {
    throw new Error("EASYERP_PUBLIC_APP_URL is required for mail AI file suggest");
  }
  return `${base}/api/internal/mail-ai/file-suggest`;
}

type FileRunRow = {
  folder_ids: string[];
  status: string;
};

/** mailbox.file_suggest_run — Child-Jobs pro Nachricht einreihen */
export async function handleMailboxFileSuggestRun(
  ctx: FileSuggestJobContext,
  job: MailJob,
): Promise<void> {
  const runId = String(job.payload.runId ?? "");
  if (!runId) throw new Error("mailbox.file_suggest_run requires payload.runId");

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows: runRows } = await client.query<FileRunRow>(
      `SELECT folder_ids, status FROM mail.email_ai_file_runs WHERE id = $1`,
      [runId],
    );
    if (runRows.length === 0) throw new Error(`file suggest run ${runId} not found`);
    const run = runRows[0];
    if (run.status === "cancelled" || run.status === "done" || run.status === "failed") return;

    await client.query(
      `UPDATE mail.email_ai_file_runs SET status = 'running' WHERE id = $1`,
      [runId],
    );

    const { rows: messageRows } = await client.query<{ id: string }>(
      `SELECT id FROM mail.email_messages
        WHERE account_id = $1 AND folder_id = ANY($2::uuid[]) AND is_draft = false`,
      [job.account_id, run.folder_ids],
    );

    if (messageRows.length === 0) {
      await client.query(
        `UPDATE mail.email_ai_file_runs SET status = 'done', finished_at = now() WHERE id = $1`,
        [runId],
      );
      return;
    }

    for (const { id: messageId } of messageRows) {
      const { rows: open } = await client.query(
        `SELECT 1 FROM mail.jobs
          WHERE job_type = 'message.file_suggest'
            AND status IN ('pending', 'running')
            AND account_id = $1
            AND (payload->>'runId') = $2
            AND (payload->>'messageId') = $3
          LIMIT 1`,
        [job.account_id, runId, messageId],
      );
      if (open.length > 0) continue;

      await enqueueJob(client, {
        tenantId: job.tenant_id,
        accountId: job.account_id,
        jobType: "message.file_suggest",
        payload: { runId, messageId },
        priority: 80,
      });
    }
  });
}

async function maybeFinalizeFileSuggestRun(
  client: pg.PoolClient,
  runId: string,
): Promise<void> {
  const { rows } = await client.query<{
    processed_count: number;
    failed_count: number;
    total_count: number;
    status: string;
  }>(
    `SELECT processed_count, failed_count, total_count, status
       FROM mail.email_ai_file_runs WHERE id = $1`,
    [runId],
  );
  const run = rows[0];
  if (!run || run.status === "done" || run.status === "cancelled") return;
  if (run.processed_count + run.failed_count >= run.total_count) {
    await client.query(
      `UPDATE mail.email_ai_file_runs SET status = 'done', finished_at = now() WHERE id = $1`,
      [runId],
    );
  }
}

/** message.file_suggest — internen Next.js-Endpunkt aufrufen */
export async function handleMessageFileSuggest(
  ctx: FileSuggestJobContext,
  job: MailJob,
): Promise<void> {
  const runId = String(job.payload.runId ?? "");
  const messageId = String(job.payload.messageId ?? "");
  if (!runId || !messageId) {
    throw new Error("message.file_suggest requires payload.runId and payload.messageId");
  }

  const cancelled = await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows: runRows } = await client.query<{ status: string }>(
      `SELECT status FROM mail.email_ai_file_runs WHERE id = $1`,
      [runId],
    );
    if (runRows.length === 0) throw new Error(`file suggest run ${runId} not found`);
    return runRows[0].status === "cancelled";
  });
  if (cancelled) return;

  const url = appFileSuggestUrl();
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ctx.config.serviceToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tenantId: job.tenant_id,
      accountId: job.account_id,
      messageId,
      runId,
    }),
    signal: AbortSignal.timeout(FILE_SUGGEST_FETCH_TIMEOUT_MS),
  });

  if (response.status === 503) {
    throw new Error(`file suggest unavailable (503): ${await response.text()}`);
  }
  if (response.status === 401) {
    throw new Error("file suggest unauthorized (401)");
  }
  if (response.status === 404) {
    throw new Error(`file suggest not found (404): ${await response.text()}`);
  }
  if (response.status === 400) {
    throw new Error(`file suggest bad request (400): ${await response.text()}`);
  }
  if (response.status === 502 || response.status === 500) {
    throw new Error(`file suggest failed (${response.status}): ${await response.text()}`);
  }
  if (!response.ok) {
    throw new Error(`file suggest unexpected status ${response.status}: ${await response.text()}`);
  }

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    await maybeFinalizeFileSuggestRun(client, runId);
  });
}

/** Tote message.file_suggest-Jobs zaehlen als fehlgeschlagen, sonst bleibt der Run ewig running. */
export function shouldCountFileSuggestJobAsFailed(
  jobType: string,
  outcome: "retried" | "dead",
): boolean {
  return jobType === "message.file_suggest" && outcome === "dead";
}

export async function failFileSuggestRun(
  ctx: FileSuggestJobContext,
  job: MailJob,
): Promise<void> {
  const runId = String(job.payload.runId ?? "");
  if (!runId) return;
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    await client.query(
      `UPDATE mail.email_ai_file_runs
          SET status = 'failed', finished_at = now()
        WHERE id = $1 AND status IN ('pending', 'running')`,
      [runId],
    );
  });
}

export async function markFileSuggestJobFailed(
  ctx: FileSuggestJobContext,
  job: MailJob,
): Promise<void> {
  const runId = String(job.payload.runId ?? "");
  if (!runId) return;
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    await client.query(
      `UPDATE mail.email_ai_file_runs
          SET failed_count = failed_count + 1
        WHERE id = $1 AND status IN ('pending', 'running')`,
      [runId],
    );
    await maybeFinalizeFileSuggestRun(client, runId);
    const { rows } = await client.query<{ status: string }>(
      `SELECT status FROM mail.email_ai_file_runs WHERE id = $1`,
      [runId],
    );
    if (rows[0]?.status === "running" || rows[0]?.status === "pending") {
      const { rows: open } = await client.query(
        `SELECT 1 FROM mail.jobs
          WHERE job_type = 'message.file_suggest'
            AND status IN ('pending', 'running')
            AND (payload->>'runId') = $1
          LIMIT 1`,
        [runId],
      );
      if (open.length === 0) {
        await client.query(
          `UPDATE mail.email_ai_file_runs
              SET status = 'failed', finished_at = now()
            WHERE id = $1 AND status IN ('pending', 'running')`,
          [runId],
        );
      }
    }
  });
}
