export type MailSendOutcome =
  | { status: "sent" }
  /** Das Postfach hat den Versand abgelehnt; `final` = keine weiteren Versuche. */
  | { status: "error"; error: string; final: boolean }
  /** Nach der Wartezeit noch in der Warteschlange. */
  | { status: "pending" };

type StatusResponse = { status: string | null; error: string | null };

/**
 * Wartet, bis der Mail-Dienst eine ausgehende Mail verschickt hat oder das Postfach sie ablehnt.
 * Der erste Fehler kommt sofort zurück (der Dienst versucht es danach noch einige Male).
 */
export async function waitForMailSend(
  messageId: string,
  options: { timeoutMs?: number; intervalMs?: number; fetchStatus?: (id: string) => Promise<StatusResponse | null> } = {},
): Promise<MailSendOutcome> {
  const { timeoutMs = 120_000, intervalMs = 3_000 } = options;
  const fetchStatus =
    options.fetchStatus ??
    (async (id: string) => {
      const res = await fetch(`/api/mail/messages/${encodeURIComponent(id)}/status`, { cache: "no-store" });
      return res.ok ? ((await res.json()) as StatusResponse) : null;
    });
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await fetchStatus(messageId).catch(() => null);
    if (state?.status === "sent") return { status: "sent" };
    if (state?.status === "failed") return { status: "error", error: state.error ?? "", final: true };
    if (state?.error) return { status: "error", error: state.error, final: false };
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return { status: "pending" };
}
