/** i18n-Key fuer Mail-KI-Fehler (Translate vs. LLM). */
export function mailAiUserErrorKey(
  status: number,
  error: string | undefined,
):
  | "mail.ai.timeout"
  | "mail.ai.unavailable"
  | "mail.ai.translateTimeout"
  | "mail.ai.translateUnavailable"
  | null {
  if (error === "LLM timeout") return "mail.ai.timeout";
  if (error === "Translate timeout") return "mail.ai.translateTimeout";
  if (
    error === "Translate host is not internal (egress guard)." ||
    error === "Translate service is not configured." ||
    error === "Translate returned unexpected payload." ||
    error?.startsWith("Translate error")
  ) {
    return "mail.ai.translateUnavailable";
  }
  if (error && !error.startsWith("LLM ") && error !== "Local LLM is not configured.") {
    return null;
  }
  if (status === 503) return "mail.ai.unavailable";
  return "mail.ai.unavailable";
}
