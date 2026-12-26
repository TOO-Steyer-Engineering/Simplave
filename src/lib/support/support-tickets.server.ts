import { createClient, createServiceRoleClient } from "@/lib/database/server";
import {
  hubCreateTicket,
  hubPostMessage,
  hubSyncTicket,
  hubUploadAttachment,
  hubUpsertTenant,
  loadHubConfig,
} from "./hub-client.server";
import type {
  CreateTicketInput,
  HubAttachmentMeta,
  SupportAttachmentRow,
  SupportMessageRow,
  SupportTicketRow,
} from "./support-ticket-types";

const SUPPORT_ATTACHMENT_BUCKET = "support-ticket-attachments";
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export function deriveSupportTicketSubject(body: string): string {
  const line = body.trim().split(/\n/)[0]?.trim() ?? "";
  if (!line) return "Support-Anfrage";
  return line.length > 80 ? `${line.slice(0, 77)}…` : line;
}

async function uploadSupportMessageAttachments(
  ctx: Awaited<ReturnType<typeof requireSupportContext>>,
  ticketId: string,
  messageId: string,
  attachmentFiles: File[],
  hubConfig: Awaited<ReturnType<typeof loadHubConfig>>,
): Promise<HubAttachmentMeta[]> {
  const hubAttachments: HubAttachmentMeta[] = [];

  for (const file of attachmentFiles) {
    if (file.size > MAX_ATTACHMENT_BYTES) throw new Error("file_too_large");
    const buffer = Buffer.from(await file.arrayBuffer());
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 80);
    const storagePath = `${ctx.tenantId}/${ticketId}/${messageId}/${timestamp}_${safeName}`;

    const { error: uploadError } = await ctx.supabase.storage
      .from(SUPPORT_ATTACHMENT_BUCKET)
      .upload(storagePath, buffer, { contentType: file.type, upsert: false });

    if (uploadError) throw new Error(uploadError.message);

    let hubMeta: HubAttachmentMeta | null = null;
    if (hubConfig) {
      try {
        hubMeta = await hubUploadAttachment(hubConfig, buffer, file.name, file.type);
      } catch {
        /* local copy remains */
      }
    }

    await ctx.supabase.from("support_ticket_attachments").insert({
      message_id: messageId,
      filename: file.name,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
      storage_bucket: SUPPORT_ATTACHMENT_BUCKET,
      storage_path: storagePath,
      hub_storage_ref: hubMeta?.storageRef ?? null,
    });

    if (hubMeta) hubAttachments.push(hubMeta);
  }

  return hubAttachments;
}

export async function requireSupportContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new Error("unauthorized");

  const tenantId = await supabase.rpc("current_tenant_id").then((r) => r.data as string | null);
  if (!tenantId) throw new Error("tenant_not_found");

  const { data: tenant } = await supabase.from("tenants").select("name").eq("id", tenantId).maybeSingle();

  return {
    supabase,
    user,
    tenantId,
    tenantName: (tenant?.name as string | undefined) ?? tenantId,
    userEmail: user.email ?? null,
  };
}

const SUPPORT_NOTIFICATION_SOURCE_TYPE = "SUPPORT_TICKET";

async function createSupportNotification(
  tenantId: string,
  userId: string,
  title: string,
  body: string,
  link: string,
  messageId: string,
) {
  const service = await createServiceRoleClient();
  const { data: existing } = await service
    .from("hr_core_notifications")
    .select("id")
    .eq("user_id", userId)
    .eq("source_type", SUPPORT_NOTIFICATION_SOURCE_TYPE)
    .eq("source_id", messageId)
    .maybeSingle();

  if (existing) return;

  const { error } = await service.from("hr_core_notifications").insert({
    tenant_id: tenantId,
    user_id: userId,
    category: "SUPPORT",
    title,
    body,
    link,
    source_type: SUPPORT_NOTIFICATION_SOURCE_TYPE,
    source_id: messageId,
  });

  if (error) throw new Error(error.message);
}

function isHubTicketMissingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("ticket_not_found") || msg.includes("hub_sync_failed");
}

async function repairHubTicketLink(
  ctx: Awaited<ReturnType<typeof requireSupportContext>>,
  hubConfig: NonNullable<Awaited<ReturnType<typeof loadHubConfig>>>,
  ticket: SupportTicketRow,
): Promise<string> {
  const { data: firstMessage } = await ctx.supabase
    .from("support_ticket_messages")
    .select("body")
    .eq("ticket_id", ticket.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  await hubUpsertTenant(hubConfig, {
    tenantId: ctx.tenantId,
    tenantName: ctx.tenantName,
  });

  const hubResult = await hubCreateTicket(hubConfig, {
    tenantId: ctx.tenantId,
    type: ticket.type as string,
    module: ticket.module as string,
    subject: ticket.subject as string,
    body: (firstMessage?.body as string | undefined) ?? ticket.subject,
    diagnostics: (ticket.diagnostics_json as Record<string, unknown>) ?? {},
    createdByEmail: ctx.userEmail,
    createdByUserId: ctx.user.id,
  });

  await ctx.supabase
    .from("support_tickets")
    .update({
      hub_ticket_id: hubResult.ticketId,
      sync_status: "synced",
      sync_error: null,
      last_synced_at: new Date().toISOString(),
    })
    .eq("id", ticket.id);

  return hubResult.ticketId;
}

export async function listSupportTickets(): Promise<SupportTicketRow[]> {
  const { supabase } = await requireSupportContext();
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as SupportTicketRow[];
}

export async function getSupportTicket(ticketId: string): Promise<{
  ticket: SupportTicketRow;
  messages: Array<SupportMessageRow & { attachments: SupportAttachmentRow[] }>;
} | null> {
  const { supabase } = await requireSupportContext();
  const { data: ticket, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("id", ticketId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!ticket) return null;

  const { data: messages } = await supabase
    .from("support_ticket_messages")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });

  const messageIds = (messages ?? []).map((m) => m.id);
  let attachments: SupportAttachmentRow[] = [];
  if (messageIds.length > 0) {
    const { data: attRows } = await supabase
      .from("support_ticket_attachments")
      .select("*")
      .in("message_id", messageIds);
    attachments = (attRows ?? []) as SupportAttachmentRow[];
  }

  const attachmentsByMessage = new Map<string, SupportAttachmentRow[]>();
  for (const att of attachments) {
    const list = attachmentsByMessage.get(att.message_id) ?? [];
    list.push(att);
    attachmentsByMessage.set(att.message_id, list);
  }

  return {
    ticket: ticket as SupportTicketRow,
    messages: (messages ?? []).map((m) => ({
      ...(m as SupportMessageRow),
      attachments: attachmentsByMessage.get(m.id) ?? [],
    })),
  };
}

export async function createSupportTicket(
  input: CreateTicketInput,
  attachmentFiles?: File[],
): Promise<{ ticketId: string }> {
  const ctx = await requireSupportContext();
  const hubConfig = await loadHubConfig();

  const { data: ticket, error: insertError } = await ctx.supabase
    .from("support_tickets")
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.user.id,
      type: input.type,
      module: input.module,
      subject: input.subject,
      status: "waiting_support",
      diagnostics_json: input.diagnostics,
      sync_status: hubConfig ? "pending" : "failed",
      sync_error: hubConfig ? null : "hub_not_configured",
    })
    .select("id")
    .single();

  if (insertError || !ticket) throw new Error(insertError?.message ?? "insert_failed");

  const { data: message, error: msgError } = await ctx.supabase
    .from("support_ticket_messages")
    .insert({
      ticket_id: ticket.id,
      author_type: "customer",
      author_user_id: ctx.user.id,
      body: input.description,
    })
    .select("id")
    .single();

  if (msgError || !message) throw new Error(msgError?.message ?? "message_insert_failed");

  const hubAttachments =
    attachmentFiles && attachmentFiles.length > 0
      ? await uploadSupportMessageAttachments(
          ctx,
          ticket.id,
          message.id,
          attachmentFiles,
          hubConfig,
        )
      : [];

  if (hubConfig) {
    try {
      await hubUpsertTenant(hubConfig, {
        tenantId: ctx.tenantId,
        tenantName: ctx.tenantName,
      });

      const hubResult = await hubCreateTicket(hubConfig, {
        tenantId: ctx.tenantId,
        type: input.type,
        module: input.module,
        subject: input.subject,
        body: input.description,
        diagnostics: input.diagnostics,
        createdByEmail: ctx.userEmail,
        createdByUserId: ctx.user.id,
        attachments: hubAttachments,
      });

      await ctx.supabase
        .from("support_tickets")
        .update({
          hub_ticket_id: hubResult.ticketId,
          sync_status: "synced",
          last_synced_at: new Date().toISOString(),
        })
        .eq("id", ticket.id);

      await ctx.supabase
        .from("support_ticket_messages")
        .update({ hub_message_id: hubResult.messageId })
        .eq("id", message.id);
    } catch (err) {
      await ctx.supabase
        .from("support_tickets")
        .update({
          sync_status: "failed",
          sync_error: err instanceof Error ? err.message : "sync_failed",
        })
        .eq("id", ticket.id);
    }
  }

  return { ticketId: ticket.id };
}

export async function postSupportTicketMessage(
  ticketId: string,
  body: string,
  attachmentFiles?: File[],
): Promise<{ messageId: string }> {
  const ctx = await requireSupportContext();
  const hubConfig = await loadHubConfig();

  const { data: ticket, error: ticketError } = await ctx.supabase
    .from("support_tickets")
    .select("*")
    .eq("id", ticketId)
    .maybeSingle();

  if (ticketError) throw new Error(ticketError.message);
  if (!ticket) throw new Error("ticket_not_found");

  const { data: message, error: msgError } = await ctx.supabase
    .from("support_ticket_messages")
    .insert({
      ticket_id: ticketId,
      author_type: "customer",
      author_user_id: ctx.user.id,
      body,
    })
    .select("id")
    .single();

  if (msgError || !message) throw new Error(msgError?.message ?? "message_insert_failed");

  const hubAttachments = await uploadSupportMessageAttachments(
    ctx,
    ticketId,
    message.id,
    attachmentFiles ?? [],
    hubConfig,
  );

  await ctx.supabase
    .from("support_tickets")
    .update({ status: "waiting_support", updated_at: new Date().toISOString() })
    .eq("id", ticketId);

  if (hubConfig && ticket.hub_ticket_id) {
    try {
      const hubResult = await hubPostMessage(hubConfig, {
        hubTicketId: ticket.hub_ticket_id,
        body,
        authorType: "customer",
        attachments: hubAttachments,
      });
      await ctx.supabase
        .from("support_ticket_messages")
        .update({ hub_message_id: hubResult.messageId })
        .eq("id", message.id);
      await ctx.supabase
        .from("support_tickets")
        .update({ sync_status: "synced", last_synced_at: new Date().toISOString(), sync_error: null })
        .eq("id", ticketId);
    } catch (err) {
      if (isHubTicketMissingError(err)) {
        try {
          const newHubTicketId = await repairHubTicketLink(ctx, hubConfig, ticket as SupportTicketRow);
          const hubResult = await hubPostMessage(hubConfig, {
            hubTicketId: newHubTicketId,
            body,
            authorType: "customer",
            attachments: hubAttachments,
          });
          await ctx.supabase
            .from("support_ticket_messages")
            .update({ hub_message_id: hubResult.messageId })
            .eq("id", message.id);
          await ctx.supabase
            .from("support_tickets")
            .update({ sync_status: "synced", last_synced_at: new Date().toISOString(), sync_error: null })
            .eq("id", ticketId);
        } catch (repairErr) {
          await ctx.supabase
            .from("support_tickets")
            .update({
              sync_status: "failed",
              sync_error: repairErr instanceof Error ? repairErr.message : "sync_failed",
            })
            .eq("id", ticketId);
        }
      } else {
        await ctx.supabase
          .from("support_tickets")
          .update({
            sync_status: "failed",
            sync_error: err instanceof Error ? err.message : "sync_failed",
          })
          .eq("id", ticketId);
      }
    }
  } else if (hubConfig && !ticket.hub_ticket_id) {
    try {
      await repairHubTicketLink(ctx, hubConfig, ticket as SupportTicketRow);
    } catch (err) {
      await ctx.supabase
        .from("support_tickets")
        .update({
          sync_status: "failed",
          sync_error: err instanceof Error ? err.message : "sync_failed",
        })
        .eq("id", ticketId);
    }
  }

  return { messageId: message.id };
}

/** Syncs all non-terminal tickets that are linked to the vendor hub (creates in-app notifications on new support replies). */
export async function syncActiveSupportTicketsFromHub(): Promise<number> {
  const ctx = await requireSupportContext();
  const hubConfig = await loadHubConfig();
  if (!hubConfig) return 0;

  const { data: tickets, error } = await ctx.supabase
    .from("support_tickets")
    .select("id")
    .eq("created_by", ctx.user.id)
    .in("status", ["open", "waiting_customer", "waiting_support"])
    .not("hub_ticket_id", "is", null);

  if (error) throw new Error(error.message);

  let total = 0;
  for (const row of tickets ?? []) {
    try {
      total += await syncSupportTicketFromHub(row.id);
    } catch {
      /* single ticket failure must not block others */
    }
  }
  return total;
}

export async function syncSupportTicketFromHub(ticketId: string): Promise<number> {
  const ctx = await requireSupportContext();
  const hubConfig = await loadHubConfig();
  if (!hubConfig) return 0;

  const { data: ticketRow } = await ctx.supabase
    .from("support_tickets")
    .select("*")
    .eq("id", ticketId)
    .maybeSingle();

  if (!ticketRow) return 0;

  let ticket = ticketRow;

  if (!ticket.hub_ticket_id) {
    try {
      await repairHubTicketLink(ctx, hubConfig, ticket as SupportTicketRow);
    } catch {
      return 0;
    }
    const { data: refreshed } = await ctx.supabase
      .from("support_tickets")
      .select("*")
      .eq("id", ticketId)
      .maybeSingle();
    if (!refreshed?.hub_ticket_id) return 0;
    ticket = refreshed;
  }

  const { data: lastMsg } = await ctx.supabase
    .from("support_ticket_messages")
    .select("created_at")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let syncResult;
  try {
    syncResult = await hubSyncTicket(
      hubConfig,
      ticket.hub_ticket_id as string,
      lastMsg?.created_at ?? null,
    );
  } catch (err) {
    if (!isHubTicketMissingError(err)) throw err;
    const newHubTicketId = await repairHubTicketLink(ctx, hubConfig, ticket as SupportTicketRow);
    syncResult = await hubSyncTicket(hubConfig, newHubTicketId, lastMsg?.created_at ?? null);
  }

  let newCount = 0;
  for (const hubMsg of syncResult.messages) {
    const { data: existing } = await ctx.supabase
      .from("support_ticket_messages")
      .select("id")
      .eq("hub_message_id", hubMsg.id)
      .maybeSingle();

    if (existing) continue;

    const { data: inserted } = await ctx.supabase
      .from("support_ticket_messages")
      .insert({
        ticket_id: ticketId,
        hub_message_id: hubMsg.id,
        author_type: hubMsg.author_type,
        body: hubMsg.body,
        created_at: hubMsg.created_at,
      })
      .select("id")
      .single();

    newCount += 1;

    if (hubMsg.author_type === "support" && inserted) {
      await createSupportNotification(
        ctx.tenantId,
        ticket.created_by as string,
        "Neue Support-Antwort",
        ticket.subject as string,
        `/support/tickets/${ticketId}`,
        inserted.id,
      );
    }

    for (const att of hubMsg.attachments ?? []) {
      if (!inserted) continue;
      await ctx.supabase.from("support_ticket_attachments").insert({
        message_id: inserted.id,
        filename: att.filename,
        mime_type: att.mimeType,
        size_bytes: att.sizeBytes,
        storage_bucket: "hub",
        storage_path: att.storageRef,
        hub_storage_ref: att.storageRef,
      });
    }
  }

  await ctx.supabase
    .from("support_tickets")
    .update({
      status: syncResult.ticket.status,
      last_synced_at: new Date().toISOString(),
      sync_status: "synced",
      sync_error: null,
      updated_at: syncResult.ticket.updated_at,
    })
    .eq("id", ticketId);

  return newCount;
}

export async function getSupportAttachmentDownloadUrl(
  attachmentId: string,
): Promise<string | null> {
  const ctx = await requireSupportContext();
  const { data: att } = await ctx.supabase
    .from("support_ticket_attachments")
    .select("*, support_ticket_messages!inner(ticket_id)")
    .eq("id", attachmentId)
    .maybeSingle();

  if (!att) return null;

  if (att.storage_bucket === "hub" && att.hub_storage_ref) {
    const hubConfig = await loadHubConfig();
    if (!hubConfig) return null;
    return `${hubConfig.hubUrl}/api/v1/attachments/${att.hub_storage_ref}`;
  }

  const { data } = await ctx.supabase.storage
    .from(att.storage_bucket)
    .createSignedUrl(att.storage_path, 3600, { download: true });

  return data?.signedUrl ?? null;
}
