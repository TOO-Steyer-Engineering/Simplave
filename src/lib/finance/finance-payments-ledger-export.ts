/**
 * Gemeinsamer Vertrag für `payments/export.csv` und `payments/export-excel.csv`
 * (gleiche Daten, gleicher Contract; nur Trennzeichen dokumentiert unterschiedlich).
 */

import { formatFinanceCsvPreamble } from "./csv-export-preamble";

export const FINANCE_PAYMENTS_LEDGER_CONTRACT_ID = "finance_payments_ledger_v1";

const LEDGER_SCOPE_LINE =
  "Tenant-scoped rows from finance_payments; full snapshot ordered by created_at descending (no URL filters).";

const LEDGER_CURRENCY_LINE =
  "amount_cents is minor units derived from stored amount per row currency_code; do not aggregate across ISO codes without FX.";

/** Tabellenkopf identisch für Comma- und Semikolon-Variante. */
export const FINANCE_PAYMENTS_LEDGER_HEADER = [
  "id",
  "invoice_id",
  "amount_cents",
  "currency_code",
  "status",
  "paid_at",
  "created_at",
  "updated_at",
] as const;

/** Zeile aus `finance_payments` wie von beiden Export-Routen gelesen. */
export type FinancePaymentsLedgerDbRow = {
  id: string;
  invoice_id: string | null;
  amount: number;
  currency_code: string;
  status: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

function cellStr(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

/**
 * Baut die CSV-Matrix (Header + Datenzeilen) — **einzige** Stelle für Spaltenfolge und Cent-Rundung.
 * `payments/export.csv` und `export-excel.csv` unterscheiden sich nur in Delimiter und Preamble-Zusatzzeile.
 */
export function financePaymentsLedgerRowsFromDb(rows: FinancePaymentsLedgerDbRow[]): string[][] {
  const out: string[][] = [[...FINANCE_PAYMENTS_LEDGER_HEADER]];
  for (const r of rows) {
    const amountCents = Math.round((r.amount ?? 0) * 100);
    out.push([
      cellStr(r.id),
      cellStr(r.invoice_id),
      cellStr(amountCents),
      cellStr(r.currency_code),
      cellStr(r.status),
      cellStr(r.paid_at),
      cellStr(r.created_at),
      cellStr(r.updated_at),
    ]);
  }
  return out;
}

/**
 * @param excelStyleDelimiter — true: Semikolon-Route; zusätzliche Boundary-Zeile zum Delimiter.
 */
export function formatFinancePaymentsLedgerPreamble(excelStyleDelimiter: boolean): string {
  const extraBoundaryLines = [
    "Timestamps paid_at, created_at, updated_at are as stored (typically UTC ISO).",
  ];
  if (excelStyleDelimiter) {
    extraBoundaryLines.push(
      "Field delimiter is semicolon (;) for Excel-friendly import in European locales; same column headers and semantics as payments/export.csv (comma delimiter)."
    );
  }
  return formatFinanceCsvPreamble({
    title: "Easy ERP — Finance payments ledger export",
    contractId: FINANCE_PAYMENTS_LEDGER_CONTRACT_ID,
    scopeLine: LEDGER_SCOPE_LINE,
    currencyLine: LEDGER_CURRENCY_LINE,
    filterSummary: "none",
    extraBoundaryLines,
  });
}
