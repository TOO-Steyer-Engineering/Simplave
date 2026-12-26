import { NextRequest, NextResponse } from "next/server";

import { getMailOAuthContext, isApiError } from "@/lib/mail/api-helpers";
import { saveMailOAuthRuntimeSettings } from "@/lib/database/runtime.server";
import { loadMailOAuthConfig, type MailOAuthProvider } from "@/lib/mail/oauth";
import { ensureMailServiceRunning } from "@/lib/runtime/mail-service-installer.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PROVIDERS: MailOAuthProvider[] = ["microsoft", "google"];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const ctx = await getMailOAuthContext();
  if (isApiError(ctx)) return ctx;

  const { provider } = await params;
  if (!PROVIDERS.includes(provider as MailOAuthProvider)) {
    return NextResponse.json({ error: "unknown_provider" }, { status: 400 });
  }
  const oauthProvider = provider as MailOAuthProvider;

  const body = (await request.json().catch(() => ({}))) as {
    clientId?: string;
    clientSecret?: string;
    tenant?: string;
  };

  const existing = await loadMailOAuthConfig(oauthProvider);
  const clientId = body.clientId?.trim() || existing?.clientId || "";
  const clientSecret = body.clientSecret?.trim() || existing?.clientSecret || "";
  if (!clientId || !clientSecret) {
    return NextResponse.json({ error: "client_id_and_secret_required" }, { status: 400 });
  }

  await saveMailOAuthRuntimeSettings(oauthProvider, {
    clientId,
    clientSecret,
    tenant: body.tenant?.trim() || existing?.tenant || "common",
  });

  // Container neu starten, damit MAIL_OAUTH_* fuer Token-Refresh im Worker ankommt.
  const started = await ensureMailServiceRunning();
  if (!started.ok) {
    return NextResponse.json(
      {
        ok: true,
        mailServiceWarning: "mail_service_unavailable",
        mailServiceError: started.error ?? "mail_service_unavailable",
      },
      { status: 200 },
    );
  }

  return NextResponse.json({ ok: true });
}
