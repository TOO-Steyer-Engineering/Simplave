export const CHAT_MESSAGE_MAX_LENGTH = 4000;

export function normalizeChatBody(
  raw: string,
): { ok: true; body: string } | { ok: false; error: "empty" | "too_long" } {
  const body = raw.trim();
  if (!body) return { ok: false, error: "empty" };
  if (body.length > CHAT_MESSAGE_MAX_LENGTH) return { ok: false, error: "too_long" };
  return { ok: true, body };
}
