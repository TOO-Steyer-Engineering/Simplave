import { NextRequest, NextResponse } from "next/server";

import { getMailOAuthConnectContext, isApiError } from "@/lib/mail/api-helpers";
import { loadMailOAuthConfig, oauthRedirectUri, type MailOAuthProvider } from "@/lib/mail/oauth";
import { resolveMailOAuthOriginFromRequest } from "@/lib/server/public-app-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PROVIDERS: MailOAuthProvider[] = ["microsoft", "google"];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const ctx = await getMailOAuthConnectContext();
  if (isApiError(ctx)) return ctx;

  const { provider } = await params;
  if (!PROVIDERS.includes(provider as MailOAuthProvider)) {
    return NextResponse.json({ error: "unknown_provider" }, { status: 400 });
  }
  const oauthProvider = provider as MailOAuthProvider;

  const config = await loadMailOAuthConfig(oauthProvider);
  const origin = resolveMailOAuthOriginFromRequest(request, oauthProvider);

  return NextResponse.json({
    configured: Boolean(config?.clientId && config.clientSecret),
    redirectUri: oauthRedirectUri(origin, oauthProvider),
    clientId: config?.clientId ?? null,
    tenant: oauthProvider === "microsoft" ? (config?.tenant ?? "common") : null,
  });
}
