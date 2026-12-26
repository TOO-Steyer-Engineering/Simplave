"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { isFinanceDeletableDraft } from "@/lib/finance/finance-document-list-intent";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

export type FinanceDraftDeleteResult = { ok: true } | { ok: false; error: string };

const TABLE: Record<Exclude<FinanceCoreDocumentKind, "order">, string> = {
  offer: "offers",
  invoice: "invoices",
  credit_note: "credit_notes",
  dunning: "dunning_notices",
};

/**
 * Löscht einen Belegentwurf (Angebot, Rechnung, Gutschrift, Mahnung) ganz, nur mit finance.manage.
 * Positionen und Statusverlauf hängen per Kaskade dran; ein Verweis aus einer Verkaufschance
 * wird vorher gelöst. Versendete Belege bleiben unantastbar (dafür gibt es Storno/Gutschrift).
 */
export async function deleteFinanceDraftDocument(
  kind: FinanceCoreDocumentKind,
  documentId: string,
  options?: { fromDetailPage?: boolean },
): Promise<FinanceDraftDeleteResult> {
  if (kind === "order") return { ok: false, error: "financeDrafts.deleteNotDraft" };
  const supabase = await createClient();
  if (!(await hasPermission(supabase, "finance.manage"))) {
    return { ok: false, error: "financeDrafts.deleteForbidden" };
  }
  const table = TABLE[kind];
  const finance = supabase.schema("finance");
  const { data: doc, error: readError } = await finance
    .from(table)
    .select("id, status")
    .eq("id", documentId)
    .maybeSingle();
  if (readError || !doc) return { ok: false, error: "financeDrafts.deleteFailed" };
  if (!isFinanceDeletableDraft(kind, doc.status as string)) {
    return { ok: false, error: "financeDrafts.deleteNotDraft" };
  }

  if (kind === "offer") {
    await supabase.schema("crm").from("opportunities").update({ offer_id: null }).eq("offer_id", documentId);
    await finance.from("offers").update({ parent_document_id: null }).eq("parent_document_id", documentId);
  }

  // RLS lässt ein verweigertes Löschen still durch; die zurückgegebene Zeile beweist es.
  const { data: deleted, error } = await finance.from(table).delete().eq("id", documentId).select("id");
  if (error || !deleted?.length) return { ok: false, error: "financeDrafts.deleteFailed" };

  // Von der Belegseite aus kein revalidatePath: das würde die gelöschte Seite neu rendern (404).
  // Der Client wechselt dann selbst auf die vorherige Seite, die frisch geladen wird.
  if (options?.fromDetailPage) return { ok: true };
  revalidatePath(Routes.finance.offers);
  revalidatePath(Routes.finance.invoicesCore);
  revalidatePath(Routes.finance.creditNotes);
  revalidatePath(Routes.finance.dunning);
  return { ok: true };
}
