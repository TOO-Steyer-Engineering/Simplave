export const FINANCE_DOCUMENT_SUBJECT_MAX_LEN = 200;

export type FinanceDocumentSubjectResult =
  | { ok: true; value: string | null }
  | { ok: false; error: "too_long" };

export type FinanceLinkFilterOption = {
  id: string;
  customer_id: string | null;
};

export function normalizeFinanceDocumentSubject(
  raw: string | null | undefined,
): FinanceDocumentSubjectResult {
  const value = raw?.trim() ?? "";
  if (!value) return { ok: true, value: null };
  if (value.length > FINANCE_DOCUMENT_SUBJECT_MAX_LEN) {
    return { ok: false, error: "too_long" };
  }
  return { ok: true, value };
}

export function formatFinanceDocumentLinkLabel(
  documentNumber: string,
  subject: string | null | undefined,
): string {
  const trimmed = subject?.trim() ?? "";
  if (!trimmed) return documentNumber;
  return `${documentNumber} · ${trimmed}`;
}

export function filterFinanceLinkOptions<T extends FinanceLinkFilterOption>(
  options: T[],
  customerId: string,
  selectedId: string,
): T[] {
  if (!customerId) {
    if (!selectedId) return [];
    return options.filter((o) => o.id === selectedId);
  }
  const matched = options.filter((o) => o.customer_id === customerId);
  if (selectedId && !matched.some((o) => o.id === selectedId)) {
    const extra = options.find((o) => o.id === selectedId);
    if (extra) return [...matched, extra];
  }
  return matched;
}

export function nextFinanceLinkIdAfterCustomerChange<T extends FinanceLinkFilterOption>(
  options: T[],
  newCustomerId: string,
  currentId: string,
): string {
  if (!currentId || !newCustomerId) return "";
  const selected = options.find((o) => o.id === currentId);
  if (!selected) return "";
  return selected.customer_id === newCustomerId ? currentId : "";
}

export function invoiceExportPdfSubjectLine(subject: string | null | undefined): string | null {
  const trimmed = subject?.trim() ?? "";
  return trimmed ? `Subject: ${trimmed}` : null;
}
