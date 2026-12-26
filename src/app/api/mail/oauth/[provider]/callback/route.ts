import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/database/server";
import { ensureMailAccountOwner } from "@/lib/mail/account-access.server";
import { authorizeMailOAuthCallback } from "@/lib/mail/api-helpers";
import { readMailOAuthCookie } from "@/lib/mail/oauth-cookie";
import { loadMailOAuthConfig, oauthRedirectUri, type MailOAuthProvider } from "@/lib/mail/oauth";
import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";
import {
  resolveMailOAuthOriginFromRequest,
  sanitizeAppReturnPath,
  sanitizePublicOrigin,
} from "@/lib/server/public-app-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DEFAULT_SETTINGS_PATH = "/dashboard/mail/settings";
const PROVIDERS: MailOAuthProvider[] = ["microsoft", "google"];

function resolveReturnPath(returnTo: string | undefined): string {
  return sanitizeAppReturnPath(returnTo) ?? DEFAULT_SETTINGS_PATH;
}

function redirectToLogin(appOrigin: string, returnPath: string, mailError: string): NextResponse {
  const path = new URL(returnPath, appOrigin);
  path.searchParams.set("mailError", mailError);
  const loginUrl = new URL("/auth/login", appOrigin);
  loginUrl.searchParams.set("next", `${path.pathname}${path.search}`);
  return NextResponse.redirect(loginUrl);
}

function redirectWith(
  appOrigin: string,
  returnPath: string,
  params: Record<string, string>,
  oauthProvider?: MailOAuthProvider,
): NextResponse {
  const url = new URL(returnPath, appOrigin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (oauthProvider) url.searchParams.set("mailOAuthProvider", oauthProvider);
  return NextResponse.redirect(url);
}

/**
 * Ordnet einen Provider-Fehler (z. B. Azure-`error`+`error_description`) einem
 * sprechenden `mailError`-Code zu und reicht die Original-Meldung als
 * `mailErrorDetail` mit — damit der Kunde direkt sieht, was zu tun ist.
 */
function classifyProviderError(
  provider: MailOAuthProvider,
  error: string,
  description: string | null,
): Record<string, string> {
  const detail = (description ?? "").trim();
  const d = detail.toLowerCase();
  const params: Record<string, string> = { mailError: error };
  if (detail) params.mailErrorDetail = detail.slice(0, 300);

  // Nutzer hat die Zustimmung abgebrochen.
  if (error === "access_denied") {
    params.mailError = "access_denied";
    return params;
  }

  if (provider === "microsoft") {
    // AADSTS50194 / AADSTS700016: Single-Tenant-App am /common-Endpunkt.
    if (
      d.includes("aadsts50194") ||
      d.includes("aadsts700016") ||
      d.includes("multi-tenant") ||
      d.includes("not supported for such applications")
    ) {
      params.mailError = "microsoft_tenant_mismatch";
      return params;
    }
    // AADSTS7000215 / invalid_client: falsches Client-Secret (oft Secret-ID statt Wert).
    if (error === "invalid_client" || d.includes("aadsts7000215") || d.includes("invalid client secret")) {
      params.mailError = "microsoft_invalid_secret";
      return params;
    }
    // AADSTS700009/650053/65001: Redirect-URI oder Berechtigungen passen nicht.
    if (d.includes("aadsts50011") || d.includes("redirect uri")) {
      params.mailError = "microsoft_redirect_mismatch";
      return params;
    }
  }

  return params;
}

/**
 * OAuth-Rueckleitung: tauscht den Code (via Mail-Service, der die Tokens
 * verschluesselt speichert und das Konto anlegt) und fuehrt zur
 * Mailkonten-Seite zurueck — mit Erfolg oder klarer Fehlermeldung.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!PROVIDERS.includes(provider as MailOAuthProvider)) {
    const oauthOrigin = resolveMailOAuthOriginFromRequest(request, "microsoft");
    return redirectWith(oauthOrigin, DEFAULT_SETTINGS_PATH, { mailError: "unknown_provider" });
  }
  const oauthProvider = provider as MailOAuthProvider;
  const oauthOrigin = resolveMailOAuthOriginFromRequest(request, oauthProvider);

  const cookieData = readMailOAuthCookie(request.cookies, oauthProvider);
  const appOrigin = sanitizePublicOrigin(cookieData?.publicOrigin) ?? oauthOrigin;
  const returnPath = resolveReturnPath(cookieData?.returnTo);

  const sp = request.nextUrl.searchParams;
  const code = sp.get("code");
  const returnedState = sp.get("state");
  const providerError = sp.get("error");
  if (providerError) {
    const description = sp.get("error_description");
    const params = classifyProviderError(oauthProvider, providerError, description);
    return redirectWith(appOrigin, returnPath, params, oauthProvider);
  }
  if (!code || !returnedState) {
    return redirectWith(appOrigin, returnPath, { mailError: "missing_code" }, oauthProvider);
  }

  if (!cookieData) return redirectWith(appOrigin, returnPath, { mailError: "state_expired" }, oauthProvider);
  if (cookieData.state !== returnedState) {
    return redirectWith(appOrigin, returnPath, { mailError: "state_mismatch" }, oauthProvider);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let tenantId: string;
  if (user) {
    const authz = await authorizeMailOAuthCallback(supabase, user.id, cookieData.tenantId);
    if (!authz.ok) {
      return redirectWith(appOrigin, returnPath, { mailError: authz.error }, oauthProvider);
    }
    tenantId = authz.tenantId;
  } else if (cookieData.tenantId) {
    // Dev-Bridge: OAuth-Callback auf localhost, Session liegt auf easyerp.localhost.
    tenantId = cookieData.tenantId;
  } else {
    return redirectToLogin(appOrigin, returnPath, "unauthorized");
  }

  const oauthConfig = await loadMailOAuthConfig(oauthProvider);
  if (!oauthConfig?.clientId || !oauthConfig.clientSecret) {
    return redirectWith(appOrigin, returnPath, { mailError: "not_configured" }, oauthProvider);
  }

  let mailConfig = await getRuntimeMailServiceConfig();
  if (!mailConfig?.enabled || !mailConfig.serviceToken || !mailConfig.port) {
    const { ensureMailServiceRunning } = await import("@/lib/runtime/mail-service-installer.server");
    const started = await ensureMailServiceRunning();
    if (!started.ok) {
      return redirectWith(appOrigin, returnPath, { mailError: "mail_service_unavailable" }, oauthProvider);
    }
    mailConfig = await getRuntimeMailServiceConfig();
  }
  if (!mailConfig?.enabled || !mailConfig.serviceToken || !mailConfig.port) {
    return redirectWith(appOrigin, returnPath, { mailError: "mail_service_unavailable" }, oauthProvider);
  }

  try {
    const res = await fetch(`http://127.0.0.1:${mailConfig.port}/internal/v1/oauth/exchange`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${mailConfig.serviceToken}` },
      body: JSON.stringify({
        provider: oauthProvider,
        tenantId,
        code,
        codeVerifier: cookieData.verifier,
        redirectUri: oauthRedirectUri(oauthOrigin, oauthProvider),
        clientId: oauthConfig.clientId,
        clientSecret: oauthConfig.clientSecret,
        tenant: oauthConfig.tenant ?? "common",
        createdByUserId: user?.id ?? cookieData.userId ?? null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      email?: string;
      error?: string;
      accountId?: string;
    };
    if (!res.ok || !data.ok) {
      return redirectWith(appOrigin, returnPath, { mailError: data.error ?? "exchange_failed" }, oauthProvider);
    }

    const ownerId = user?.id ?? cookieData.userId;
    let accountId = data.accountId;
    if (!accountId && data.email) {
      const { data: row } = await supabase
        .schema("mail")
        .from("email_accounts")
        .select("id")
        .eq("email_address", data.email.trim().toLowerCase())
        .maybeSingle();
      accountId = row?.id as string | undefined;
    }
    if (accountId && ownerId) {
      await ensureMailAccountOwner(supabase, tenantId, accountId, ownerId).catch(() => undefined);
    }

    const response = redirectWith(
      appOrigin,
      returnPath,
      { mailConnected: data.email ?? "1" },
      oauthProvider,
    );
    response.cookies.delete(`mail_oauth_${oauthProvider}`);
    return response;
  } catch (error) {
    return redirectWith(
      appOrigin,
      returnPath,
      { mailError: error instanceof Error ? error.message.slice(0, 120) : "exchange_error" },
      oauthProvider,
    );
  }
}
