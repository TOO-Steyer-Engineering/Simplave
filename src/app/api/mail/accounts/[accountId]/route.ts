import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { encryptMailSecret } from "@/lib/mail/crypto";
import { buildMailAccountUpdate } from "@/lib/mail/account-patch";
import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ accountId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;
  const { accountId } = await params;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const mapped = buildMailAccountUpdate(body);
  if (!mapped.ok) return NextResponse.json({ error: mapped.error }, { status: 400 });
  const update = mapped.update;

  if (body.username !== undefined || body.password !== undefined) {
    const mailConfig = await getRuntimeMailServiceConfig();
    if (!mailConfig?.credentialsKey) {
      return NextResponse.json({ error: "credentials key missing" }, { status: 503 });
    }
    update.credentials_encrypted = encryptMailSecret(
      JSON.stringify({ username: body.username ?? "", password: body.password ?? "" }),
      mailConfig.credentialsKey,
    );
    update.status = "pending"; // Verbindung neu testen
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "no fields to update" }, { status: 400 });
  }

  const { error } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .update(update)
    .eq("id", accountId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "account_updated",
    accountId,
    payload: { fields: Object.keys(update).filter((f) => f !== "credentials_encrypted") },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;
  const { accountId } = await params;

  const { error } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .delete()
    .eq("id", accountId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "account_deleted",
    accountId,
  });

  return NextResponse.json({ ok: true });
}
