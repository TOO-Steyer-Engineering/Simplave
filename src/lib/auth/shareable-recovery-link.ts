/**
 * Recovery-Links für manuelles Teilen (Chat/Mail).
 * GoTrue-`/verify`-URLs werden beim ersten GET verbraucht — WhatsApp-Vorschauen
 * und Mail-Scanner machen genau das. Die Landing-Seite ruft verify erst nach
 * einem Klick auf.
 */
export function buildShareableRecoveryLink(input: {
  origin: string;
  hashedToken?: string | null;
  actionLink?: string | null;
}): string | null {
  const hashed =
    input.hashedToken?.trim() || tokenFromActionLink(input.actionLink);
  if (!hashed) return null;

  let origin: string;
  try {
    origin = new URL(input.origin).origin;
  } catch {
    return null;
  }

  const url = new URL("/auth/reset-password", `${origin}/`);
  url.searchParams.set("token_hash", hashed);
  url.searchParams.set("type", "recovery");
  return url.toString();
}

function tokenFromActionLink(actionLink: string | null | undefined): string | null {
  const trimmed = actionLink?.trim();
  if (!trimmed) return null;
  try {
    const token = new URL(trimmed).searchParams.get("token")?.trim();
    return token || null;
  } catch {
    return null;
  }
}
