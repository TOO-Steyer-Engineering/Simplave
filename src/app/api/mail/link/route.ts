import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { copyMailAttachmentsToProject } from "@/lib/mail/copy-mail-attachments-to-project.server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    messageId?: string;
    entityType?: string;
    entityId?: string;
    linkRole?: "primary" | "secondary";
    secondaryEntities?: Array<{ entity_type: string; entity_id: string }>;
  } | null;
  if (!body?.messageId || !body.entityType || !body.entityId) {
    return NextResponse.json({ error: "messageId, entityType, entityId required" }, { status: 400 });
  }

  const { error } = await ctx.supabase.schema("mail").rpc("link_message", {
    p_message_id: body.messageId,
    p_entity_type: body.entityType,
    p_entity_id: body.entityId,
    p_link_role: body.linkRole ?? "primary",
    p_secondary_entities: body.secondaryEntities ?? [],
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  let copyWarning = false;
  if (body.entityType === "project") {
    const copyResult = await copyMailAttachmentsToProject({
      supabase: ctx.supabase,
      tenantId: ctx.tenantId,
      messageId: body.messageId,
      projectId: body.entityId,
    });
    if (copyResult.error) copyWarning = true;
  }

  return NextResponse.json(copyWarning ? { ok: true, copyWarning: true } : { ok: true });
}

export async function DELETE(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    messageId?: string;
    linkId?: string | null;
    reason?: string | null;
  } | null;
  if (!body?.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });

  const { error } = await ctx.supabase.schema("mail").rpc("unlink_message", {
    p_message_id: body.messageId,
    p_link_id: body.linkId ?? null,
    p_reason: body.reason ?? null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  return NextResponse.json({ ok: true });
}
