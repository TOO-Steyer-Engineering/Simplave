"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { runFinanceDatevExport } from "@/lib/finance/datev/run-export.server";
import { DATEV_DOCUMENT_KINDS } from "@/lib/finance/datev/types";
import type { DatevDocumentKind } from "@/lib/finance/datev/types";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

export async function startFinanceDatevExport(formData: FormData): Promise<{ ok: true; runId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "UNAUTHENTICATED" };
  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  if (!tenantId) return { ok: false, error: "NO_TENANT" };

  const targetId = String(formData.get("target_id") ?? "");
  const dateFrom = String(formData.get("date_from") ?? "");
  const dateTo = String(formData.get("date_to") ?? "");
  const includeExported = formData.get("include_exported") === "on";
  const kinds = DATEV_DOCUMENT_KINDS.filter((kind) => formData.get(`kind_${kind}`) === "on");
  if (!targetId || !dateFrom || !dateTo) return { ok: false, error: "MISSING_FIELDS" };
  if (kinds.length === 0) return { ok: false, error: "NO_KINDS" };

  const result = await runFinanceDatevExport(supabase, {
    tenantId: String(tenantId),
    userId: user.id,
    targetId,
    dateFrom,
    dateTo,
    kinds: kinds as DatevDocumentKind[],
    includeExported,
  });
  if (!result.runId) return { ok: false, error: result.error ?? "EXPORT_FAILED" };
  revalidatePath(Routes.finance.datevExport);
  return { ok: true, runId: result.runId };
}
