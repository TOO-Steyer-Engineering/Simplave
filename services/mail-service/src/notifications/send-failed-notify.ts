import type { MailServiceConfig } from "../config.js";
import { appBaseUrl } from "./app-url.js";

export type SendFailedNotice = {
  tenantId: string;
  userIds: string[];
  messageId: string;
  subject: string | null;
  to: string[];
  error: string;
};

/** Text der Meldung: an wen, welcher Betreff, was das Postfach gesagt hat. */
export function sendFailedCopy(input: Pick<SendFailedNotice, "subject" | "to" | "error">): { title: string; body: string } {
  const subject = input.subject?.trim() || "(kein Betreff)";
  const to = input.to.length > 0 ? input.to.slice(0, 3).join(", ") + (input.to.length > 3 ? " …" : "") : "unbekannt";
  return {
    title: "Mail nicht gesendet",
    body: `„${subject}“ an ${to} wurde nicht verschickt. Grund: ${input.error.slice(0, 300)}`,
  };
}

/**
 * Meldet einen endgültig gescheiterten Versand an die App (Benachrichtigung und Push).
 * Gelingt das nicht, bleibt die Mail trotzdem als „fehlgeschlagen“ in der Mail-Ansicht sichtbar.
 */
export async function notifySendFailed(config: MailServiceConfig, notice: SendFailedNotice): Promise<boolean> {
  if (notice.userIds.length === 0) return false;
  const base = appBaseUrl();
  if (!base) return false;
  const copy = sendFailedCopy(notice);
  const res = await fetch(`${base}/api/internal/notifications`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.serviceToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      tenantId: notice.tenantId,
      userIds: notice.userIds,
      category: "WARNING",
      title: copy.title,
      body: copy.body,
      link: `/dashboard/mail?folder=__unsent__&message=${encodeURIComponent(notice.messageId)}`,
      sourceType: "MAIL_SEND_FAILED",
      sourceId: notice.messageId,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  return res.ok;
}
