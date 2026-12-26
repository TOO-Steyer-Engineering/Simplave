import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";

const DRAFT_STATUSES: Record<FinanceCoreDocumentKind, ReadonlySet<string>> = {
  offer: new Set(["draft", "request"]),
  invoice: new Set(["draft"]),
  order: new Set(["open"]),
  credit_note: new Set(["draft"]),
  dunning: new Set(["draft"]),
};

export function financeDocumentAllowsDraftSave(
  kind: FinanceCoreDocumentKind,
  status: string | null | undefined,
): boolean {
  if (!status) return false;
  return DRAFT_STATUSES[kind].has(status);
}

/** Angebot „Anfrage“ wird beim Speichern zum Entwurf. Andere Arbeitsstände bleiben. */
export function financeDocumentDraftStatus(
  kind: FinanceCoreDocumentKind,
  status: string,
): string {
  if (kind === "offer" && status === "request") return "draft";
  return status;
}
