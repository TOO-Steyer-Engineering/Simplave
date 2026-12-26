import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { encryptMailSecret } from "@/lib/mail/crypto";
import { resolveMailAccountSyncMode } from "@/lib/mail/default-mail-sync-mode";
import { loadMailAccounts } from "@/lib/mail/queries";
import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";
import { ensureMailAccountOwner } from "@/lib/mail/account-access.server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const scope = request.nextUrl.searchParams.get("scope") === "manage" ? "manage" : "use";
  const ctx = await getMailApiContext(scope === "manage" ? "manage" : "read");
  if (isApiError(ctx)) return ctx;
  const accounts = await loadMailAccounts(ctx.supabase, { purpose: scope, userId: ctx.userId });
  return NextResponse.json({ accounts });
}

type CreateAccountBody = {
  kind?: "personal" | "team" | "shared";
  provider: "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail";
  displayName: string;
  emailAddress: string;
  targetMailboxAddress?: string | null;
  ewsUrl?: string | null;
  imapHost?: string | null;
  imapPort?: number | null;
  imapTls?: boolean;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpTls?: boolean;
  allowSelfSigned?: boolean;
  authMethod?: "basic" | "ntlm" | "oauth";
  username?: string | null;
  password?: string | null;
  syncMode?: "push" | "polling" | "manual";
  calendarSyncEnabled?: boolean;
  contactsSyncEnabled?: boolean;
  signatureHtml?: string | null;
};

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as CreateAccountBody | null;
  if (!body?.provider || !body.displayName?.trim() || !body.emailAddress?.trim()) {
    return NextResponse.json({ error: "provider, displayName, emailAddress required" }, { status: 400 });
  }

  // Credentials serverseitig verschluesseln — Klartext verlaesst diese Route nicht.
  let credentialsEncrypted: string | null = null;
  if (body.username || body.password) {
    const mailConfig = await getRuntimeMailServiceConfig();
    if (!mailConfig?.credentialsKey) {
      return NextResponse.json(
        { error: "mail service not provisioned (credentials key missing)" },
        { status: 503 },
      );
    }
    credentialsEncrypted = encryptMailSecret(
      JSON.stringify({ username: body.username ?? "", password: body.password ?? "" }),
      mailConfig.credentialsKey,
    );
  }

  const { data, error } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .insert({
      tenant_id: ctx.tenantId,
      kind: body.kind ?? "personal",
      provider: body.provider,
      display_name: body.displayName.trim(),
      email_address: body.emailAddress.trim().toLowerCase(),
      target_mailbox_address: body.targetMailboxAddress?.trim() || null,
      ews_url: body.ewsUrl?.trim() || null,
      imap_host: body.imapHost?.trim() || null,
      imap_port: body.imapPort ?? null,
      imap_tls: body.imapTls ?? true,
      smtp_host: body.smtpHost?.trim() || null,
      smtp_port: body.smtpPort ?? null,
      smtp_tls: body.smtpTls ?? true,
      allow_self_signed: body.allowSelfSigned ?? false,
      auth_method: body.authMethod ?? "basic",
      credentials_encrypted: credentialsEncrypted,
      sync_mode: resolveMailAccountSyncMode(body.provider, body.syncMode),
      calendar_sync_enabled: body.calendarSyncEnabled ?? false,
      contacts_sync_enabled: body.contactsSyncEnabled ?? false,
      signature_html: body.signatureHtml ?? null,
      status: "pending",
      created_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  await ensureMailAccountOwner(ctx.supabase, ctx.tenantId, data.id, ctx.userId);

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "account_created",
    accountId: data.id,
    payload: { provider: body.provider, email: body.emailAddress },
  });

  return NextResponse.json({ id: data.id }, { status: 201 });
}
