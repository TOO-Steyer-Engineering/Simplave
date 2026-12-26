import { NextRequest, NextResponse } from "next/server";

import { prepareMailHandoff } from "@/lib/ai/mail-handoff-service.server";
import type { MailHandoffKind, MailHandoffPrepareInput } from "@/lib/ai/mail-prefill-types";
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

  if (!kind) return jsonError(400, "invalid_kind");
  if (!customerId) return jsonError(400, "customer_required");

  const input: MailHandoffPrepareInput = {
    kind,
    customerId,
    dunningLevel:
      typeof (body as { dunningLevel?: unknown }).dunningLevel === "number"
        ? (body as { dunningLevel: number }).dunningLevel
        : undefined,
    documentType:
      typeof (body as { documentType?: unknown }).documentType === "string"
        ? ((body as { documentType: MailHandoffPrepareInput["documentType"] }).documentType)
        : undefined,
    documentId:
      typeof (body as { documentId?: unknown }).documentId === "string"
        ? (body as { documentId: string }).documentId.trim()
        : undefined,
    draftId:
      typeof (body as { draftId?: unknown }).draftId === "string"
        ? (body as { draftId: string }).draftId.trim()
        : undefined,
    draftText:
      typeof (body as { draftText?: unknown }).draftText === "string"
        ? (body as { draftText: string }).draftText
        : undefined,
    customerName:
      typeof (body as { customerName?: unknown }).customerName === "string"
        ? (body as { customerName: string }).customerName.trim()
        : undefined,
  };

  const result = await prepareMailHandoff(supabase, tenantId, input);
  return NextResponse.json({ ok: true, ...result });
}
