export function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message ?? "";
  if (typeof err === "string") return err;

  if (err && typeof err === "object" && !Array.isArray(err) && "message" in err) {
    const msg = (err as { message?: string | number | boolean | null }).message;
    if (typeof msg === "string") return msg;
    if (msg == null) return "";
    return String(msg);
  }

  if (err == null) return "";
  return String(err);
}
