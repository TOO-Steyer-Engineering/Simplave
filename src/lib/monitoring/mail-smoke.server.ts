import "server-only";

import { Client } from "pg";

import {
  getDatabaseRuntimeSettings,
  getRuntimeMonitoringConfig,
  updateRuntimeMonitoringConfig,
} from "@/lib/database/runtime.server";
import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";

/**
 * Versandprüfung nach dem Deploy: Das gewählte Testpostfach schickt eine kurze Mail an sich
 * selbst über den echten Mail-Dienst. Gelingt das nicht, bekommt der Inhaber des Postfachs
 * eine Benachrichtigung mit dem Grund.
 */

export const SMOKE_SUBJECT_PREFIX = "[Simplave-Prüfung]";
const DEFAULT_TIMEOUT_MS = 120_000;
const POLL_MS = 3_000;

export type SmokeResult = {
  ok: boolean;
  status: "sent" | "failed" | "timeout" | "not_configured" | "error";
  error: string | null;
  ms: number;
  messageId: string | null;
};

type Account = { id: string; tenant_id: string; email_address: string; created_by: string | null };

export async function runMailSmokeTest(options: { timeoutMs?: number; label?: string } = {}): Promise<SmokeResult> {
  const started = Date.now();
  const monitoring = await getRuntimeMonitoringConfig();
  if (!monitoring.smokeAccountId) {
    return { ok: false, status: "not_configured", error: null, ms: 0, messageId: null };
  }
  const settings = await getDatabaseRuntimeSettings();
  if (!settings.databaseUrl) {
    return { ok: false, status: "error", error: "Keine Datenbank konfiguriert", ms: 0, messageId: null };
  }

  const client = new Client({ connectionString: settings.databaseUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  let result: SmokeResult;
  let account: Account | null = null;
  try {
    const found = await client.query<Account>(
      `SELECT id, tenant_id, email_address, created_by FROM mail.email_accounts WHERE id = $1`,
      [monitoring.smokeAccountId],
    );
    account = found.rows[0] ?? null;
    if (!account) {
      result = { ok: false, status: "error", error: "Testpostfach existiert nicht mehr", ms: 0, messageId: null };
    } else {
      const messageId = await queueSmokeMail(client, account, options.label);
      result = await waitForSend(client, messageId, started, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    }
  } catch (error) {
    result = { ok: false, status: "error", error: error instanceof Error ? error.message : String(error), ms: Date.now() - started, messageId: null };
  } finally {
    await client.end().catch(() => undefined);
  }

  await updateRuntimeMonitoringConfig({
    lastSmoke: { at: new Date().toISOString(), ok: result.ok, status: result.status, error: result.error, ms: result.ms },
  }).catch(() => undefined);
  // Bei „failed“ meldet der Mail-Dienst selbst; hier nur Zeitüberschreitung und andere Fehler.
  if (!result.ok && result.status !== "failed" && account) await notifySmokeFailure(account, result).catch(() => undefined);
  return result;
}

async function queueSmokeMail(client: Client, account: Account, label?: string): Promise<string> {
  const subject = `${SMOKE_SUBJECT_PREFIX} Versand nach Deploy ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const body = [
    "Diese Mail schickt Simplave nach jedem Deploy an das Testpostfach, um den Versand zu prüfen.",
    label ? `Stand: ${label}` : "",
    "Sie kann gelöscht werden.",
  ]
    .filter(Boolean)
    .join("\n");
  await client.query("BEGIN");
  try {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO mail.email_messages (tenant_id, account_id, direction, is_draft, subject, body_text, send_status)
       VALUES ($1, $2, 'outbound', false, $3, $4, 'queued') RETURNING id`,
      [account.tenant_id, account.id, subject, body],
    );
    const messageId = inserted.rows[0].id;
    await client.query(
      `INSERT INTO mail.email_recipients (tenant_id, message_id, kind, address, name, position)
       VALUES ($1, $2, 'to', $3, NULL, 0)`,
      [account.tenant_id, messageId, account.email_address],
    );
    // Nur ein Versuch: eine Prüfung soll den Fehler zeigen, nicht später doch noch senden.
    await client.query(
      `INSERT INTO mail.jobs (tenant_id, account_id, job_type, payload, priority, max_attempts)
       VALUES ($1, $2, 'message.send', jsonb_build_object('messageId', $3::text), 5, 1)`,
      [account.tenant_id, account.id, messageId],
    );
    await client.query("COMMIT");
    await client.query("NOTIFY mail_jobs").catch(() => undefined);
    return messageId;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}

async function waitForSend(client: Client, messageId: string, started: number, timeoutMs: number): Promise<SmokeResult> {
  while (Date.now() - started < timeoutMs) {
    const { rows } = await client.query<{ send_status: string | null; send_error: string | null }>(
      `SELECT send_status, send_error FROM mail.email_messages WHERE id = $1`,
      [messageId],
    );
    const row = rows[0];
    if (row?.send_status === "sent") return { ok: true, status: "sent", error: null, ms: Date.now() - started, messageId };
    if (row?.send_status === "failed" || row?.send_error) {
      return { ok: false, status: "failed", error: row.send_error, ms: Date.now() - started, messageId };
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  // Nicht mehr nachträglich senden, wenn der Dienst hängt.
  await client
    .query(`UPDATE mail.jobs SET status = 'dead', finished_at = now(), last_error = 'Prüfung abgelaufen' WHERE job_type = 'message.send' AND payload->>'messageId' = $1 AND status IN ('pending', 'running')`, [messageId])
    .catch(() => undefined);
  return { ok: false, status: "timeout", error: "Mail-Dienst hat die Testmail nicht rechtzeitig verschickt", ms: Date.now() - started, messageId };
}

async function notifySmokeFailure(account: Account, result: SmokeResult) {
  if (!account.created_by) return;
  const supabase = await createServiceRoleClient();
  await createInAppNotifications(supabase, {
    tenantId: account.tenant_id,
    userIds: [account.created_by],
    category: "WARNING",
    title: "Mailversand nach Deploy gestört",
    body: `Die Testmail an das Testpostfach ging nicht raus (${result.status}). ${result.error ?? ""}`.trim(),
    link: "/settings/data-hosting/status",
    sourceType: "MAIL_SMOKE_FAILED",
    sourceId: result.messageId,
  });
}
