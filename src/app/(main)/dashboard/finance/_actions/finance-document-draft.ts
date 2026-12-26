"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import {
  financeCoreDocumentFullPageHref,
  isFinanceCoreDocumentKind,
  type FinanceCoreDocumentKind,
} from "@/lib/finance/finance-core-document-kind";
import { Routes } from "@/lib/routes";
import {
  financeDocumentAllowsDraftSave,
  financeDocumentDraftStatus,
} from "@/lib/finance/finance-document-draft";

const TABLE: Record<FinanceCoreDocumentKind, string> = {
  offer: "offers",
  invoice: "invoices",
  order: "orders",
  credit_note: "credit_notes",
  dunning: "dunning_notices",
};

const LIST_PATH: Record<FinanceCoreDocumentKind, string> = {
  offer: Routes.finance.offers,
  invoice: Routes.finance.invoicesCore,
  order: Routes.finance.orders,
  credit_note: Routes.finance.creditNotes,
  dunning: Routes.finance.dunning,
};

export async function saveFinanceDocumentAsDraft(
  kind: FinanceCoreDocumentKind,
  documentId: string,
): Promise<{ ok: true } | { ok: false; error: "forbidden" | "not_found" | "not_draft" | "failed" }> {
  if (!isFinanceCoreDocumentKind(kind) || !documentId) return { ok: false, error: "not_found" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "forbidden" };
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "forbidden" };
  }

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return { ok: false, error: "forbidden" };

  const { data: row, error: readError } = await supabase
    .schema("finance")
    .from(TABLE[kind])
    .select("id, status")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (readError || !row) return { ok: false, error: "not_found" };
  const status = String((row as { status?: string }).status ?? "");
  if (!financeDocumentAllowsDraftSave(kind, status)) return { ok: false, error: "not_draft" };

  const nextStatus = financeDocumentDraftStatus(kind, status);
  const { error } = await supabase
    .schema("finance")
    .from(TABLE[kind])
    .update({ status: nextStatus })
    .eq("id", documentId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: "failed" };

  revalidatePath(LIST_PATH[kind]);
  const detail = financeCoreDocumentFullPageHref(kind, documentId);
  if (detail) revalidatePath(detail);
  return { ok: true };
}
