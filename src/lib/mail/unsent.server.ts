import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createServiceRoleClient } from "@/lib/database/server";

/**
 * „Nicht gesendet“: ausgehende Mails, die das Postfach abgelehnt hat oder die hängen.
 * Sie gehen nur wieder raus, wenn jemand sie bewusst erneut sendet.
 */

/** Ab dieser Wartezeit gilt eine Mail in der Warteschlange als hängend. */
export const UNSENT_STALE_MINUTES = 10;

export type UnsentMessage = {
  id: string;
  account_id: string;
  subject: string | null;
  send_status: "queued" | "sending" | "failed";
  send_error: string | null;
  created_at: string;
  has_attachments: boolean;
  to: string[];
};

type Row = Omit<UnsentMessage, "to"> & { email_recipients?: { kind: string; address: string; position: number }[] };

export async function loadUnsentMessages(supabase: SupabaseClient, now = new Date()): Promise<UnsentMessage[]> {
  const staleBefore = new Date(now.getTime() - UNSENT_STALE_MINUTES * 60_000).toISOString();
  const { data, error } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, account_id, subject, send_status, send_error, created_at, has_attachments, email_recipients(kind, address, position)")
    .eq("direction", "outbound")
    .eq("is_draft", false)
    .or(`send_status.eq.failed,and(send_status.in.(queued,sending),created_at.lt.${staleBefore})`)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map(({ email_recipients, ...row }) => ({
    ...row,
    to: (email_recipients ?? [])
      .filter((r) => r.kind === "to")
      .sort((a, b) => a.position - b.position)
      .map((r) => r.address),
  }));
}

/** Darf diese Mail erneut gesendet oder verworfen werden? (nur abgelehnte oder hängende) */
export function isUnsent(row: { send_status: string | null; created_at: string; direction?: string }, now = new Date()): boolean {
  if (row.direction && row.direction !== "outbound") return false;
  if (row.send_status === "failed") return true;
  if (row.send_status !== "queued" && row.send_status !== "sending") return false;
  return new Date(row.created_at).getTime() < now.getTime() - UNSENT_STALE_MINUTES * 60_000;
}

async function loadUnsentRow(supabase: SupabaseClient, messageId: string) {
  const { data } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, tenant_id, account_id, direction, send_status, created_at")
    .eq("id", messageId)
    .maybeSingle();
  return data as { id: string; tenant_id: string; account_id: string; direction: string; send_status: string | null; created_at: string } | null;
}

/** Offene Versandaufträge der Mail beenden, damit nichts doppelt oder nachträglich rausgeht. */
async function stopPendingSendJobs(messageId: string, reason: string) {
  const service = await createServiceRoleClient();
  await service
    .schema("mail")
    .from("jobs")
    .update({ status: "dead", finished_at: new Date().toISOString(), last_error: reason })
    .eq("job_type", "message.send")
    .eq("payload->>messageId", messageId)
    .in("status", ["pending", "running"]);
}

export type UnsentActionResult = { ok: true } | { ok: false; status: number; error: string };

export async function resendUnsentMessage(supabase: SupabaseClient, messageId: string): Promise<UnsentActionResult> {
  const row = await loadUnsentRow(supabase, messageId);
  if (!row) return { ok: false, status: 404, error: "not found" };
  if (!isUnsent(row)) return { ok: false, status: 409, error: "not unsent" };
  await stopPendingSendJobs(messageId, "ersetzt durch erneutes Senden");
  const { error } = await supabase.schema("mail").rpc("queue_send", { p_message_id: messageId });
  if (error) return { ok: false, status: 422, error: error.message };
  return { ok: true };
}

export async function discardUnsentMessage(supabase: SupabaseClient, messageId: string): Promise<UnsentActionResult> {
  const row = await loadUnsentRow(supabase, messageId);
  if (!row) return { ok: false, status: 404, error: "not found" };
  if (!isUnsent(row)) return { ok: false, status: 409, error: "not unsent" };
  await stopPendingSendJobs(messageId, "verworfen");
  const { error } = await supabase
    .schema("mail")
    .from("email_messages")
    .update({ send_status: "cancelled" })
    .eq("id", messageId);
  if (error) return { ok: false, status: 422, error: error.message };
  return { ok: true };
}

/**
 * „Bearbeiten und senden“: Anhänge der alten Mail an die neue hängen (gleiche Dateien im
 * Speicher) und die alte verwerfen. Nur für Mails, die der Aufrufer sehen darf.
 */
export async function replaceUnsentMessage(
  supabase: SupabaseClient,
  oldMessageId: string,
  newMessageId: string,
): Promise<UnsentActionResult> {
  const row = await loadUnsentRow(supabase, oldMessageId);
  if (!row) return { ok: false, status: 404, error: "not found" };
  if (!isUnsent(row)) return { ok: false, status: 409, error: "not unsent" };
  const service = await createServiceRoleClient();
  const { data: attachments } = await service
    .schema("mail")
    .from("email_attachments")
    .select("tenant_id, filename, content_type, size_bytes, is_inline, content_id, storage_bucket, storage_path")
    .eq("message_id", oldMessageId)
    .not("storage_path", "is", null);
  const rows = (attachments ?? []) as Record<string, unknown>[];
  for (const att of rows) {
    const { error } = await service.schema("mail").from("email_attachments").insert({ ...att, message_id: newMessageId, download_status: "stored" });
    if (error) return { ok: false, status: 422, error: error.message };
  }
  if (rows.length > 0) {
    await service.schema("mail").from("email_messages").update({ has_attachments: true }).eq("id", newMessageId);
  }
  return discardUnsentMessage(supabase, oldMessageId);
}
