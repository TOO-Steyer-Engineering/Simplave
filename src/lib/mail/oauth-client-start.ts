import {
  needsLocalhostOAuthBridge,
  resolveMailOAuthOrigin,
} from "@/lib/mail/oauth-public-origin";
import type { MailOAuthProvider } from "@/lib/mail/oauth";

/**
 * Microsoft Azure erlaubt http-Redirects nur unter localhost.
 * Wenn die App unter easyerp.localhost laeuft, zuerst auf localhost umschalten,
 * damit OAuth-Cookie und Callback auf demselben Host landen.
 */
export function redirectToLocalhostMailOAuthBridge(params: {
  provider: MailOAuthProvider;
  returnTo: string;
  bridgePath: string;
}): boolean {
  if (typeof window === "undefined") return false;
  if (!needsLocalhostOAuthBridge(window.location.origin, params.provider)) return false;

  const localhostOrigin = resolveMailOAuthOrigin(window.location.origin, params.provider);
  const url = new URL(params.bridgePath, localhostOrigin);
  url.searchParams.set("mailOAuthStart", params.provider);
  url.searchParams.set("returnTo", params.returnTo);
  url.searchParams.set("publicOrigin", window.location.origin);
  window.location.href = url.toString();
  return true;
}

export function readMailOAuthAutoStart(): {
  provider: MailOAuthProvider;
  returnTo: string;
  publicOrigin: string;
} | null {
  if (typeof window === "undefined") return null;
  const sp = new URLSearchParams(window.location.search);
  const provider = sp.get("mailOAuthStart");
  if (provider !== "microsoft" && provider !== "google") return null;
  const returnTo = sp.get("returnTo")?.trim() || "/dashboard/mail/settings";
  const publicOrigin = sp.get("publicOrigin")?.trim() || window.location.origin;
  sp.delete("mailOAuthStart");
  sp.delete("returnTo");
  sp.delete("publicOrigin");
  const qs = sp.toString();
  window.history.replaceState({}, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  return { provider, returnTo, publicOrigin };
}
