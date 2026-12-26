import type { MailOAuthProvider } from "@/lib/mail/oauth";

export type MailOAuthCookiePayload = {
  state: string;
  verifier: string;
  tenantId: string;
  userId?: string;
  returnTo?: string;
  /** Ursprüngliche App-URL (z. B. easyerp.localhost) — finale Redirects nach OAuth. */
  publicOrigin?: string;
};

export function parseMailOAuthCookie(
  raw: string | undefined,
): MailOAuthCookiePayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as MailOAuthCookiePayload;
    if (!parsed?.state || !parsed?.verifier || !parsed?.tenantId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readMailOAuthCookie(
  cookies: { get: (name: string) => { value: string } | undefined },
  provider: MailOAuthProvider,
): MailOAuthCookiePayload | null {
  return parseMailOAuthCookie(cookies.get(`mail_oauth_${provider}`)?.value);
}
