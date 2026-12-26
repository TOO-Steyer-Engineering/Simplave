import { NextRequest, NextResponse } from "next/server";

import { createServiceRoleClient } from "@/lib/database/server";
import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { loadEntityLinks, loadMessageDetail } from "@/lib/mail/queries";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ messageId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const { messageId } = await params;

  const message = await loadMessageDetail(ctx.supabase, messageId);
  if (!message) return NextResponse.json({ error: "not found" }, { status: 404 });
  const links = await loadEntityLinks(ctx.supabase, messageId);
  return NextResponse.json({ message, links });
}

/**
 * Enqueued einen Provider-Spiegelungs-Job. Insert laeuft ueber service_role,
 * NACHDEM der tenant-scoped Client die Nachricht via RLS verifiziert hat.
 */
async function enqueueMirrorJob(
  tenantId: string,
  accountId: string,
  jobType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const service = await createServiceRoleClient();
  await service.schema("mail").from("jobs").insert({
    tenant_id: tenantId,
    account_id: accountId,
    job_type: jobType,
    payload,
    priority: 50,
  });
}

type PatchBody = {
  isRead?: boolean;
  isFlagged?: boolean;
  isArchived?: boolean;
  categories?: string[];
  targetFolderId?: string;
};

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  const { messageId } = await params;
  const body = (await request.json().catch(() => null)) as PatchBody | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const { data: message } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .select("id, account_id, folder_id, is_read")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) return NextResponse.json({ error: "not found" }, { status: 404 });

  const update: Record<string, unknown> = {};
  if (typeof body.isRead === "boolean") update.is_read = body.isRead;
  if (typeof body.isFlagged === "boolean") update.is_flagged = body.isFlagged;
  if (typeof body.isArchived === "boolean") update.is_archived = body.isArchived;
  if (Array.isArray(body.categories)) update.categories = body.categories;
  if (body.targetFolderId) update.folder_id = body.targetFolderId;

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "no fields to update" }, { status: 400 });
  }

  const { error } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .update(update)
    .eq("id", messageId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  if (typeof body.isRead === "boolean" && message.folder_id) {
    const { count } = await ctx.supabase
      .schema("mail")
      .from("email_messages")
      .select("id", { count: "exact", head: true })
      .eq("folder_id", message.folder_id)
      .eq("is_read", false);
    await ctx.supabase
      .schema("mail")
      .from("email_folders")
      .update({ unread_count: count ?? 0 })
      .eq("id", message.folder_id);
  }

  // Provider-Spiegelung (bidirektional)
  if (body.targetFolderId) {
    await enqueueMirrorJob(ctx.tenantId, message.account_id, "message.move", {
      messageId,
      targetFolderId: body.targetFolderId,
    });
  } else if (typeof body.isRead === "boolean" || typeof body.isFlagged === "boolean") {
    await enqueueMirrorJob(ctx.tenantId, message.account_id, "message.set_flags", {
      messageId,
      isRead: body.isRead,
      isFlagged: body.isFlagged,
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  const { messageId } = await params;

  const { data: message } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .select("id, account_id, is_draft, subject")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (message.is_draft) {
    // Drafts existieren nur lokal — direkt loeschen
    const { error } = await ctx.supabase
      .schema("mail")
      .from("email_messages")
      .delete()
      .eq("id", messageId);
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  } else {
    await enqueueMirrorJob(ctx.tenantId, message.account_id, "message.delete", { messageId });
  }

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "email_deleted",
    messageId,
    accountId: message.account_id,
    payload: { subject: message.subject, draft: message.is_draft },
  });

  return NextResponse.json({ ok: true });
}
