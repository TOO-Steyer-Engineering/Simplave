import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { getRuntimeMailServiceConfig, type MailOAuthAppConfig } from "@/lib/database/runtime.server";
import { mailOAuthRedirectUri } from "@/lib/mail/oauth-public-origin";

/**
 * OAuth-Metadaten fuer "Mit Microsoft/Google verbinden".
 * Der Client-Secret bleibt serverseitig (Next.js -> Mail-Service ueber
 * Loopback); der Browser erhaelt nur die fertige Authorize-URL.
 */

export type MailOAuthProvider = "microsoft" | "google";

export const MAIL_PROVIDER_FOR_OAUTH: Record<MailOAuthProvider, "microsoft365_graph" | "google_gmail"> = {
  microsoft: "microsoft365_graph",
  google: "google_gmail",
};

/** Muss zu services/mail-service MICROSOFT_GRAPH_SCOPES passen. */
export const MICROSOFT_SCOPES = [
  "offline_access",
  "openid",
  "email",
  "profile",
  // User.Read: Graph /me (E-Mail/UPN) — ohne das schlaegt der Callback mit userinfo_failed fehl.
  "https://graph.microsoft.com/User.Read",
  "https://graph.microsoft.com/Mail.ReadWrite",
  "https://graph.microsoft.com/Mail.Send",
  // Kalender unter /dashboard/mail/calendar
  "https://graph.microsoft.com/Calendars.ReadWrite",
  "https://graph.microsoft.com/Calendars.Read.Shared",
  "https://graph.microsoft.com/Group.Read.All",
];

const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.modify",
];

export function getMailOAuthConfig(
  provider: MailOAuthProvider,
  stored: Awaited<ReturnType<typeof getRuntimeMailServiceConfig>>,
): MailOAuthAppConfig | null {
  // Env-Override (fuer Betreiber/Hersteller) vor runtime-config.
  const envId = process.env[`MAIL_OAUTH_${provider.toUpperCase()}_CLIENT_ID`];
  const envSecret = process.env[`MAIL_OAUTH_${provider.toUpperCase()}_CLIENT_SECRET`];
  if (envId && envSecret) {
    return {
      clientId: envId,
      clientSecret: envSecret,
      tenant: process.env.MAIL_OAUTH_MICROSOFT_TENANT ?? "common",
    };
  }
  const cfg = provider === "microsoft" ? stored?.microsoftOAuth : stored?.googleOAuth;
  if (cfg?.clientId && cfg.clientSecret) return cfg;
  return null;
}

export async function loadMailOAuthConfig(provider: MailOAuthProvider): Promise<MailOAuthAppConfig | null> {
  const stored = await getRuntimeMailServiceConfig();
  return getMailOAuthConfig(provider, stored);
}

export function generatePkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function buildAuthorizeUrl(params: {
  provider: MailOAuthProvider;
  clientId: string;
  tenant?: string | null;
  redirectUri: string;
  state: string;
  challenge: string;
  loginHint?: string;
}): string {
  if (params.provider === "microsoft") {
    const tenant = params.tenant?.trim() || "common";
    const url = new URL(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`);
    url.searchParams.set("client_id", params.clientId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_mode", "query");
    url.searchParams.set("scope", MICROSOFT_SCOPES.join(" "));
    url.searchParams.set("state", params.state);
    url.searchParams.set("code_challenge", params.challenge);
    url.searchParams.set("code_challenge_method", "S256");
    // Kontoauswahl erzwingen — sonst landet ein zweites Microsoft-Konto oft
    // still auf dem bereits angemeldeten office@-Konto.
    url.searchParams.set("prompt", "select_account");
    if (params.loginHint) url.searchParams.set("login_hint", params.loginHint);
    return url.toString();
  }
  // Google
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  if (params.loginHint) url.searchParams.set("login_hint", params.loginHint);
  return url.toString();
}

export function oauthRedirectUri(origin: string, provider: MailOAuthProvider): string {
  return mailOAuthRedirectUri(origin, provider);
}
