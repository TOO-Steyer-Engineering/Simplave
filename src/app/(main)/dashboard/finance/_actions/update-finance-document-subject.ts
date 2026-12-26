"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { normalizeFinanceDocumentSubject } from "@/lib/finance/finance-document-subject";
import { Routes } from "@/lib/routes";

export type FinanceDocumentSubjectKind = "offer" | "order" | "invoice";

export type UpdateFinanceDocumentSubjectResult =
  | { ok: true }
  | { ok: false; error: "unauthorized" | "forbidden" | "too_long" | "update_failed" };

const TABLE: Record<FinanceDocumentSubjectKind, "offers" | "orders" | "invoices"> = {
  offer: "offers",
  order: "orders",
  invoice: "invoices",
};

const REVALIDATE: Record<FinanceDocumentSubjectKind, string> = {
  offer: Routes.finance.offers,
  order: Routes.finance.orders,
  invoice: Routes.finance.invoices,
};

export async function updateFinanceDocumentSubject(input: {
  kind: FinanceDocumentSubjectKind;
  id: string;
  subject: string | null;
}): Promise<UpdateFinanceDocumentSubjectResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "unauthorized" };
  try {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } catch {
    return { ok: false, error: "forbidden" };
  }

  const normalized = normalizeFinanceDocumentSubject(input.subject);
  if (!normalized.ok) return { ok: false, error: "too_long" };

  const { error } = await supabase
    .schema("finance")
    .from(TABLE[input.kind])
    .update({ subject: normalized.value })
    .eq("id", input.id);

  if (input.kind === "invoice") {
    const { error: legacyError } = await supabase
      .from("finance_invoices")
      .update({ subject: normalized.value })
      .eq("id", input.id);
    if (error && legacyError) return { ok: false, error: "update_failed" };
  } else if (error) {
    return { ok: false, error: "update_failed" };
  }

  revalidatePath(REVALIDATE[input.kind]);
  revalidatePath(`${REVALIDATE[input.kind]}/${input.id}`);
  if (input.kind === "invoice") {
    revalidatePath(Routes.finance.invoicesCore);
    revalidatePath(`${Routes.finance.invoicesCore}/${input.id}`);
  }
  return { ok: true };
}
