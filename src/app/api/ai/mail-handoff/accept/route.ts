import { NextRequest, NextResponse } from "next/server";

import { getAiTaskById, updateAiTask } from "@/lib/ai/ai-tasks-service";
import type { DocumentTaskSlots } from "@/lib/ai/document-task-types";
import type { MailHandoffKind } from "@/lib/ai/mail-prefill-types";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HANDOFF_KINDS = new Set<MailHandoffKind>(["dunning", "document_send"]);

type MailHandoffAuditEntry = {
  acceptedAt: string;
  userId: string;
  kind: MailHandoffKind;
  customerId: string;
};

function jsonError(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError(401, "auth");

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return jsonError(403, "forbidden");
  }

  if (!(await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]))) {
    return jsonError(403, "forbidden");
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return jsonError(400, "no_tenant");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "invalid_json");
  }

  const kindRaw = (body as { kind?: unknown }).kind;
  const kind = typeof kindRaw === "string" && HANDOFF_KINDS.has(kindRaw as MailHandoffKind)
    ? (kindRaw as MailHandoffKind)
    : undefined;
  const customerId =
    typeof (body as { customerId?: unknown }).customerId === "string"
      ? (body as { customerId: string }).customerId.trim()
      : "";
  const draftId =
    typeof (body as { draftId?: unknown }).draftId === "string"
      ? (body as { draftId: string }).draftId.trim()
      : undefined;
  const taskId =
    typeof (body as { taskId?: unknown }).taskId === "string"
      ? (body as { taskId: string }).taskId.trim()
      : undefined;

  if (!kind) return jsonError(400, "invalid_kind");
  if (!customerId) return jsonError(400, "customer_required");

  const auditEntry: MailHandoffAuditEntry = {
    acceptedAt: new Date().toISOString(),
    userId: user.id,
    kind,
    customerId,
  };

  if (draftId) {
    const { data: draft, error: fetchError } = await supabase
      .from("ai_drafts")
      .select("input_snapshot")
      .eq("id", draftId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (fetchError || !draft) {
      return jsonError(404, "draft_not_found");
    }

    const snapshot =
      draft.input_snapshot && typeof draft.input_snapshot === "object" && !Array.isArray(draft.input_snapshot)
        ? (draft.input_snapshot as Record<string, unknown>)
        : {};

    const { error: updateError } = await supabase
      .from("ai_drafts")
      .update({
        input_snapshot: {
          ...snapshot,
          _mail_handoff: auditEntry,
        },
      })
      .eq("id", draftId)
      .eq("tenant_id", tenantId);

    if (updateError) {
      return jsonError(500, "draft_update_failed");
    }
  }

  if (taskId) {
    const task = await getAiTaskById(supabase, taskId);
    if (!task || task.tenant_id !== tenantId) {
      return jsonError(404, "task_not_found");
    }

    const slots: DocumentTaskSlots & { _mail_handoff?: MailHandoffAuditEntry } = {
      ...(task.slots ?? {}),
      _mail_handoff: auditEntry,
    };
    const updated = await updateAiTask(supabase, taskId, { slots });
    if (!updated) {
      return jsonError(500, "task_update_failed");
    }
  }

  return NextResponse.json({ ok: true });
}
