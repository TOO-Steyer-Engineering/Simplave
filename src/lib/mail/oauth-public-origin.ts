import type { MailOAuthProvider } from "@/lib/mail/oauth";

/**
 * Microsoft Azure akzeptiert fuer http-Dev nur redirect_uri unter http://localhost
 * (optional mit Port) — nicht http://easyerp.localhost o. a.
 */
export function resolveMailOAuthOrigin(origin: string, provider?: MailOAuthProvider): string {
  const trimmed = origin.replace(/\/+$/u, "");
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:") {
      return trimmed;
    }

    const isLocalDevHost =
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "0.0.0.0" ||
      url.hostname.endsWith(".localhost");

    if (isLocalDevHost) {
      url.hostname = "localhost";
      url.protocol = "http:";
      return url.origin;
    }

    if (provider === "microsoft" && url.protocol === "http:") {
      url.hostname = "localhost";
      return url.origin;
    }

    return trimmed;
  } catch {
    return trimmed;
  }
}

/** OAuth-Cookie und Callback muessen auf demselben Host laufen (localhost in Dev). */
export function needsLocalhostOAuthBridge(currentOrigin: string, provider: MailOAuthProvider): boolean {
  if (provider !== "microsoft") return false;
  try {
    const normalized = resolveMailOAuthOrigin(currentOrigin, provider);
    return normalized !== currentOrigin.replace(/\/+$/u, "");
  } catch {
    return false;
  }
}

export function mailOAuthRedirectUri(origin: string, provider: MailOAuthProvider): string {
  const base = resolveMailOAuthOrigin(origin, provider);
  return `${base}/api/mail/oauth/${provider}/callback`;
}
