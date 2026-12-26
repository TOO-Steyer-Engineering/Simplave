import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createServiceRoleClient } from "@/lib/database/server";

import { loadMessageDetail } from "./queries";

/**
 * Versand-Helfer: legt die ausgehende Nachricht via RPC mail.create_draft an
 * und reiht sie mit mail.queue_send in die Worker-Queue ein.
 * Reply/Forward berechnen die Vorbelegung aus der Originalnachricht.
 */

export type SendRecipient = { address: string; name?: string | null };

export type SendMailParams = {
  accountId: string;
  to: SendRecipient[];
  cc?: SendRecipient[];
  bcc?: SendRecipient[];
  subject: string;
  bodyHtml?: string | null;
  bodyText?: string | null;
  inReplyToMessageId?: string | null;
  /** true: nur Draft anlegen, nicht senden */
  draftOnly?: boolean;
};

/** Vom Server erzeugte Datei (z. B. Beleg-PDF), nie direkt aus dem Request-Body. */
export type OutgoingMailFile = { filename: string; contentType: string; content: Uint8Array };

const MAIL_ATTACHMENTS_BUCKET = "mail-attachments";

/**
 * Legt Anhänge einer ausgehenden Nachricht ab: Blob in der storage-api, Zeile in
 * mail.email_attachments. Der Mail-Worker hängt sie beim Senden an.
 */
async function storeOutgoingAttachments(messageId: string, files: OutgoingMailFile[]): Promise<void> {
  const service = await createServiceRoleClient();
  const { data: message, error } = await service
    .schema("mail")
    .from("email_messages")
    .select("tenant_id")
    .eq("id", messageId)
    .maybeSingle();
  if (error || !message) throw new Error(error?.message ?? "message not found");
  const tenantId = String((message as { tenant_id: string }).tenant_id);
  for (const file of files) {
    const attachmentId = crypto.randomUUID();
    const path = `tenant/${tenantId}/${messageId}/${attachmentId}`;
    const upload = await service.storage
      .from(MAIL_ATTACHMENTS_BUCKET)
      .upload(path, file.content, { contentType: file.contentType, upsert: true });
    if (upload.error) throw new Error(upload.error.message);
    const { error: insertError } = await service.schema("mail").from("email_attachments").insert({
      id: attachmentId,
      tenant_id: tenantId,
      message_id: messageId,
      filename: file.filename,
      content_type: file.contentType,
      size_bytes: file.content.byteLength,
      is_inline: false,
      storage_bucket: MAIL_ATTACHMENTS_BUCKET,
      storage_path: path,
      download_status: "stored",
    });
    if (insertError) throw new Error(insertError.message);
  }
}

export async function createAndQueueMail(
  supabase: SupabaseClient,
  params: SendMailParams,
  files: OutgoingMailFile[] = [],
  /** Läuft nach dem Anlegen, vor dem Einreihen (z. B. Anhänge einer ersetzten Mail übernehmen). */
  beforeQueue?: (messageId: string) => Promise<void>,
): Promise<{ messageId: string; jobId: string | null }> {
  const { data: messageId, error } = await supabase.schema("mail").rpc("create_draft", {
    p_account_id: params.accountId,
    p_to: params.to,
    p_cc: params.cc ?? [],
    p_bcc: params.bcc ?? [],
    p_subject: params.subject,
    p_body_html: params.bodyHtml ?? null,
    p_body_text: params.bodyText ?? null,
    p_in_reply_to_message_id: params.inReplyToMessageId ?? null,
  });
  if (error || !messageId) throw new Error(error?.message ?? "create_draft failed");

  if (files.length > 0) await storeOutgoingAttachments(messageId as string, files);
  if (beforeQueue) await beforeQueue(messageId as string);

  if (params.draftOnly) return { messageId: messageId as string, jobId: null };

  const { data: jobId, error: sendError } = await supabase
    .schema("mail")
    .rpc("queue_send", { p_message_id: messageId });
  if (sendError) throw new Error(sendError.message);
  return { messageId: messageId as string, jobId: String(jobId) };
}

export async function buildReplyPrefill(
  supabase: SupabaseClient,
  originalMessageId: string,
  mode: "reply" | "reply_all" | "forward",
): Promise<{
  accountId: string;
  to: SendRecipient[];
  cc: SendRecipient[];
  subject: string;
  quotedHtml: string;
} | null> {
  const original = await loadMessageDetail(supabase, originalMessageId);
  if (!original) return null;

  const replyTo = original.recipients.filter((r) => r.kind === "reply_to");
  const senderTarget: SendRecipient[] =
    replyTo.length > 0
      ? replyTo.map((r) => ({ address: r.address, name: r.name }))
      : original.from_address
        ? [{ address: original.from_address, name: original.from_name }]
        : [];

  let to: SendRecipient[] = [];
  let cc: SendRecipient[] = [];
  if (mode === "reply") {
    to = senderTarget;
  } else if (mode === "reply_all") {
    to = senderTarget;
    cc = original.recipients
      .filter((r) => r.kind === "to" || r.kind === "cc")
      .map((r) => ({ address: r.address, name: r.name }));
  }

  const prefix = mode === "forward" ? "WG: " : "AW: ";
  const subject = /^((re|aw|fwd?|wg)\s*:\s*)/i.test(original.subject)
    ? original.subject
    : `${prefix}${original.subject}`;

  const dateLabel = original.received_at ?? original.sent_at ?? "";
  const quotedBody = original.body_html ?? (original.body_text ? `<pre>${original.body_text}</pre>` : "");
  const quotedHtml = `<br/><br/><blockquote style="border-left:2px solid #ccc;margin:0;padding-left:8px;color:#555">
<p>Am ${dateLabel} schrieb ${original.from_name ?? original.from_address ?? ""} &lt;${original.from_address ?? ""}&gt;:</p>
${quotedBody}
</blockquote>`;

  return { accountId: original.account_id, to, cc, subject, quotedHtml };
}
