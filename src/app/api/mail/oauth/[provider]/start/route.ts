import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";

import { getMailOAuthConnectContext, isApiError } from "@/lib/mail/api-helpers";
import {
  buildAuthorizeUrl,
  generatePkce,
  loadMailOAuthConfig,
  oauthRedirectUri,
  type MailOAuthProvider,
} from "@/lib/mail/oauth";
import { mailServiceHealth } from "@/lib/mail/mail-service-client";
import { ensureMailServiceRunning } from "@/lib/runtime/mail-service-installer.server";
import { resolveMailOAuthOriginFromRequest, resolvePublicOriginFromRequest, sanitizePublicOrigin } from "@/lib/server/public-app-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PROVIDERS: MailOAuthProvider[] = ["microsoft", "google"];

/**
 * Startet den "Mit Microsoft/Google verbinden"-Flow.
 * Liefert die Authorize-URL (Browser leitet dorthin um) oder einen klaren
 * Hinweis, wenn der Betreiber noch keine OAuth-App hinterlegt hat.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const ctx = await getMailOAuthConnectContext();
  if (isApiError(ctx)) return ctx;

  const { provider } = await params;
  if (!PROVIDERS.includes(provider as MailOAuthProvider)) {
    return NextResponse.json({ error: "unknown_provider" }, { status: 400 });
  }
  const oauthProvider = provider as MailOAuthProvider;

  const config = await loadMailOAuthConfig(oauthProvider);
  if (!config?.clientId || !config.clientSecret) {
    return NextResponse.json({ error: "not_configured" }, { status: 409 });
  }

  // Callback tauscht den Code nur, wenn easyerp-mail-service laeuft.
  const healthy = await mailServiceHealth();
  if (!healthy) {
    const started = await ensureMailServiceRunning();
    if (!started.ok) {
      return NextResponse.json(
        { error: "mail_service_unavailable", detail: started.error ?? null },
        { status: 503 },
      );
    }
  }

  const body = (await request.json().catch(() => ({}))) as {
    loginHint?: string;
    returnTo?: string;
    publicOrigin?: string;
  };
  const origin = resolveMailOAuthOriginFromRequest(request, oauthProvider);
  const publicOrigin =
    sanitizePublicOrigin(body.publicOrigin) ??
    sanitizePublicOrigin(resolvePublicOriginFromRequest(request)) ??
    origin;
  const redirectUri = oauthRedirectUri(origin, oauthProvider);
  const state = randomBytes(16).toString("base64url");
  const { verifier, challenge } = generatePkce();

  const url = buildAuthorizeUrl({
    provider: oauthProvider,
    clientId: config.clientId,
    tenant: config.tenant,
    redirectUri,
    state,
    challenge,
    loginHint: body.loginHint,
  });

  const response = NextResponse.json({ url });
  // Kurzlebiges httpOnly-Cookie traegt PKCE-Verifier + State durch den Redirect.
  response.cookies.set(
    `mail_oauth_${oauthProvider}`,
    JSON.stringify({
      state,
      verifier,
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      returnTo: body.returnTo,
      publicOrigin,
    }),
    { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/" },
  );
  return response;
}
