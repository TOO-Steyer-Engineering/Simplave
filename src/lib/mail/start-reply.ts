import type { ComposePrefill } from "@/components/mail/ComposeDialog";

/**
 * Holt die Vorbelegung fuer Antworten und Weiterleiten.
 * Geteilt von Nachrichtenliste (Kontextmenue) und Detailansicht (Buttons).
 */
export async function startMailReply(
  messageId: string,
  mode: "reply" | "reply_all" | "forward",
): Promise<ComposePrefill | null> {
  const endpoint = mode === "forward" ? "/api/mail/forward" : "/api/mail/reply";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messageId, mode: mode === "forward" ? undefined : mode }),
  });
  if (!res.ok) return null;
  return (await res.json()) as ComposePrefill;
}
