import type pg from "pg";

import { withTenant } from "../db/pool.js";
import { enqueueJob } from "../queue/queue.js";

export type NotifySyncReason = "mail" | "calendar";

export type NotifySyncResult = {
  jobId: string | null;
  skipped: boolean;
};

/**
 * Enqueues targeted sync jobs after Graph change notifications.
 * Skips insert when an equivalent pending job already exists (debounce).
 */
export async function enqueueNotifySync(
  pool: pg.Pool,
  params: { tenantId: string; accountId: string; reason: NotifySyncReason },
): Promise<NotifySyncResult> {
  return withTenant(pool, params.tenantId, async (client) => {
    if (params.reason === "mail") {
      return enqueueMailNotifySync(client, params);
    }
    return enqueueCalendarNotifySync(client, params);
  });
}

async function enqueueMailNotifySync(
  client: pg.PoolClient,
  params: { tenantId: string; accountId: string },
): Promise<NotifySyncResult> {
  const { rows } = await client.query<{ id: string }>(
    `SELECT id FROM mail.email_folders WHERE account_id = $1 AND role = 'inbox' LIMIT 1`,
    [params.accountId],
  );
  const inboxFolderId = rows[0]?.id;
  if (!inboxFolderId) return { jobId: null, skipped: false };

  const { rows: pending } = await client.query(
    `SELECT 1 FROM mail.jobs
      WHERE job_type = 'folder.sync' AND status IN ('pending', 'running')
        AND (payload->>'folderId')::uuid = $1 LIMIT 1`,
    [inboxFolderId],
  );
  if (pending.length > 0) return { jobId: null, skipped: true };

  const jobId = await enqueueJob(client, {
    tenantId: params.tenantId,
    accountId: params.accountId,
    jobType: "folder.sync",
    payload: { folderId: inboxFolderId },
    priority: 5,
  });
  return { jobId, skipped: false };
}

async function enqueueCalendarNotifySync(
  client: pg.PoolClient,
  params: { tenantId: string; accountId: string },
): Promise<NotifySyncResult> {
  const { rows: pending } = await client.query(
    `SELECT 1 FROM mail.jobs
      WHERE job_type = 'calendar.sync' AND status IN ('pending', 'running')
        AND account_id = $1 LIMIT 1`,
    [params.accountId],
  );
  if (pending.length > 0) return { jobId: null, skipped: true };

  const jobId = await enqueueJob(client, {
    tenantId: params.tenantId,
    accountId: params.accountId,
    jobType: "calendar.sync",
    priority: 4,
  });
  return { jobId, skipped: false };
}
