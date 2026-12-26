/**
 * GoTrue v2 baut Recovery-/Invite-Links oft als `SITE_URL/verify?...`.
 * In EasyERP liegt Verify hinter dem Self-Hosted-Proxy
 * (`/api/database/auth/v1/verify`). Ohne Umschreiben landet der Nutzer auf 404.
 */
const VERIFY_PATHS = new Set(["/verify", "/auth/v1/verify"]);

export function normalizeAuthActionLink(actionLink: string): string {
  const trimmed = actionLink.trim();
  if (!trimmed) return trimmed;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return trimmed;
  }

  if (!VERIFY_PATHS.has(url.pathname)) return trimmed;

  url.pathname = "/api/database/auth/v1/verify";
  return url.toString();
}
