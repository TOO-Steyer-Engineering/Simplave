import { NextResponse } from "next/server";

import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Mail-Aktionen fuer Node-RED (easyerp-action):
 *   sendMail      { tenantId, accountId, to[], subject, bodyHtml?, bodyText? }
 *   replyMail     { tenantId, messageId, bodyHtml?, bodyText? }
 *   archiveMail   { tenantId, messageId }
 *   linkMail      { tenantId, messageId, entityType, entityId }  (assignCustomer/Project/Supplier)
 * Alle Aufrufe laufen ueber service_role, tenant-gescoped per Filter.
 */

type MailActionBody = {
  action?: "sendMail" | "replyMail" | "archiveMail" | "linkMail";
  tenantId?: string;
  accountId?: string;
  messageId?: string;
  to?: Array<{ address: string; name?: string | null }> | string[];
  subject?: string;
  bodyHtml?: string | null;
  bodyText?: string | null;
  entityType?: string;
  entityId?: string;
};

function normalizeRecipients(
  input: MailActionBody["to"],
): Array<{ address: string; name?: string | null }> {
  if (!Array.isArray(input)) return [];
  return input
    .map((r) => (typeof r === "string" ? { address: r } : r))
    .filter((r) => r && typeof r.address === "string" && r.address.includes("@"));
}

export async function POST(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as MailActionBody | null;
  const tenantId = body?.tenantId?.trim();
  if (!body?.action || !tenantId) {
    return NextResponse.json(
      { error: "missing_params", message: "action und tenantId sind erforderlich." },
      { status: 400 },
    );
  }

  const service = await createServiceRoleClient();
  const mail = service.schema("mail");

  switch (body.action) {
    case "sendMail": {
      const to = normalizeRecipients(body.to);
      if (!body.accountId || to.length === 0 || !body.subject) {
        return NextResponse.json(
          { error: "missing_params", message: "accountId, to[] und subject sind erforderlich." },
          { status: 400 },
        );
      }
      const { data: account } = await mail
        .from("email_accounts")
        .select("id, email_address")
        .eq("id", body.accountId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (!account) {
        return NextResponse.json({ error: "not_found", message: "Konto nicht gefunden." }, { status: 404 });
      }

      const { data: message, error } = await mail
        .from("email_messages")
        .insert({
          tenant_id: tenantId,
          account_id: body.accountId,
          direction: "outbound",
          is_draft: false,
          subject: body.subject,
          from_address: account.email_address,
          body_html: body.bodyHtml ?? null,
          body_text: body.bodyText ?? null,
          send_status: "queued",
        })
        .select("id")
        .single();
      if (error || !message) {
        return NextResponse.json({ error: "insert_failed", message: error?.message }, { status: 422 });
      }
      await mail.from("email_recipients").insert(
        to.map((r, i) => ({
          tenant_id: tenantId,
          message_id: message.id,
          kind: "to",
          address: r.address,
          name: r.name ?? null,
          position: i,
        })),
      );
      await mail.from("jobs").insert({
        tenant_id: tenantId,
        account_id: body.accountId,
        job_type: "message.send",
        payload: { messageId: message.id },
        priority: 10,
      });
      return NextResponse.json({ ok: true, messageId: message.id });
    }

    case "replyMail": {
      if (!body.messageId || (!body.bodyHtml && !body.bodyText)) {
        return NextResponse.json(
          { error: "missing_params", message: "messageId und bodyHtml/bodyText sind erforderlich." },
          { status: 400 },
        );
      }
      const { data: original } = await mail
        .from("email_messages")
        .select("id, account_id, thread_id, subject, from_address, internet_message_id")
        .eq("id", body.messageId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (!original?.from_address) {
        return NextResponse.json({ error: "not_found", message: "Nachricht nicht gefunden." }, { status: 404 });
      }
      const { data: account } = await mail
        .from("email_accounts")
        .select("email_address")
        .eq("id", original.account_id)
        .maybeSingle();

      const subject = /^((re|aw)\s*:\s*)/i.test(original.subject)
        ? original.subject
        : `AW: ${original.subject}`;
      const { data: reply, error } = await mail
        .from("email_messages")
        .insert({
          tenant_id: tenantId,
          account_id: original.account_id,
          thread_id: original.thread_id,
          direction: "outbound",
          is_draft: false,
          subject,
          from_address: account?.email_address ?? null,
          body_html: body.bodyHtml ?? null,
          body_text: body.bodyText ?? null,
          in_reply_to: original.internet_message_id,
          send_status: "queued",
        })
        .select("id")
        .single();
      if (error || !reply) {
        return NextResponse.json({ error: "insert_failed", message: error?.message }, { status: 422 });
      }
      await mail.from("email_recipients").insert({
        tenant_id: tenantId,
        message_id: reply.id,
        kind: "to",
        address: original.from_address,
        position: 0,
      });
      await mail.from("jobs").insert({
        tenant_id: tenantId,
        account_id: original.account_id,
        job_type: "message.send",
        payload: { messageId: reply.id },
        priority: 10,
      });
      return NextResponse.json({ ok: true, messageId: reply.id });
    }

    case "archiveMail": {
      if (!body.messageId) {
        return NextResponse.json({ error: "missing_params", message: "messageId erforderlich." }, { status: 400 });
      }
      const { error } = await mail
        .from("email_messages")
        .update({ is_archived: true })
        .eq("id", body.messageId)
        .eq("tenant_id", tenantId);
      if (error) return NextResponse.json({ error: "update_failed", message: error.message }, { status: 422 });
      return NextResponse.json({ ok: true });
    }

    case "linkMail": {
      if (!body.messageId || !body.entityType || !body.entityId) {
        return NextResponse.json(
          { error: "missing_params", message: "messageId, entityType, entityId erforderlich." },
          { status: 400 },
        );
      }
      // Registry-validiert; primary nur, wenn noch keiner existiert
      const { data: hasPrimary } = await mail
        .from("email_entity_links")
        .select("id")
        .eq("message_id", body.messageId)
        .eq("link_role", "primary")
        .eq("is_suggestion", false)
        .is("unlinked_at", null)
        .limit(1)
        .maybeSingle();
      const { error } = await mail.from("email_entity_links").insert({
        tenant_id: tenantId,
        message_id: body.messageId,
        entity_type: body.entityType,
        entity_id: body.entityId,
        link_role: hasPrimary ? "secondary" : "primary",
        confidence: 1.0,
        source: "rule",
      });
      if (error) return NextResponse.json({ error: "link_failed", message: error.message }, { status: 422 });
      await mail
        .from("email_messages")
        .update({ link_status: "linked" })
        .eq("id", body.messageId)
        .eq("tenant_id", tenantId);
      return NextResponse.json({ ok: true });
    }

    default:
      return NextResponse.json({ error: "unknown_action" }, { status: 400 });
  }
}
