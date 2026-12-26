/**
 * Gemeinsame CSV-Export-Preambles für Finance: Boundary-/Scope-/Währungs-Hinweise ohne neue Berechnungslogik.
 */

import type { OpenItemsFilters } from "./open-items-service";
import type { AccountsPayableFilters } from "./accounts-payable-types";

export type FinanceCsvPreambleOptions = {
  title: string;
  contractId: string;
  scopeLine: string;
  currencyLine: string;
  /** Kurzbeschreibung der aktiven Filter / Query; leer = Zeile wird weggelassen */
  filterSummary?: string;
  rowLimitHint?: string;
  extraBoundaryLines?: string[];
};

const DEFAULT_BOUNDARIES = [
  "Operational row-level export; not a management consolidated total or cross-domain rollup.",
  "Do not sum monetary columns across different currency_code values without explicit FX conversion.",
] as const;

/**
 * Textzeilen mit `#`-Präfix vor dem eigentlichen CSV (UTF-8); keine zusätzliche Datenlogik.
 */
export function formatFinanceCsvPreamble(
  options: FinanceCsvPreambleOptions,
  generatedAt: Date = new Date()
): string {
  const iso = generatedAt.toISOString();
  const lines: string[] = [
    `# ${options.title}`,
    `# contract: ${options.contractId}`,
    `# generated_at: ${iso}`,
    `# scope: ${options.scopeLine}`,
    `# currency: ${options.currencyLine}`,
  ];
  if (options.filterSummary !== undefined && options.filterSummary !== "") {
    lines.push(`# filters: ${options.filterSummary}`);
  }
  if (options.rowLimitHint) {
    lines.push(`# row_limit: ${options.rowLimitHint}`);
  }
  for (const b of [...DEFAULT_BOUNDARIES, ...(options.extraBoundaryLines ?? [])]) {
    lines.push(`# boundary: ${b}`);
  }
  return lines.join("\n") + "\n";
}

/** Kompakte Filter-Zusammenfassung für Open-Items-Export (URL-Parameter-Spiegel). */
export function summarizeOpenItemsFiltersForExport(f: OpenItemsFilters): string {
  const parts: string[] = [];
  if (f.overdueOnly) parts.push("overdue=1");
  if (f.dunningEligibleOnly) parts.push("dunning=1");
  if (f.search) parts.push(`q=${JSON.stringify(f.search)}`);
  if (f.customerId) parts.push(`customer=${f.customerId}`);
  if (f.agingBucket) parts.push(`aging=${f.agingBucket}`);
  if (f.receivablesStatus) parts.push(`status=${f.receivablesStatus}`);
  if (f.minAmountCents != null && f.minAmountCents > 0) {
    parts.push(`minAmountCents=${f.minAmountCents}`);
  }
  if (f.priorityBand) parts.push(`priority=${f.priorityBand}`);
  if (f.evaluationDate) parts.push(`asOf=${f.evaluationDate}`);
  if (f.dueSlice) parts.push(`dueSlice=${f.dueSlice}`);
  if (f.sortMode && f.sortMode !== "priority") parts.push(`sort=${f.sortMode}`);
  if (f.limit != null) parts.push(`limit=${f.limit}`);
  return parts.length > 0 ? parts.join("; ") : "none";
}

/** Kompakte Filter-Zusammenfassung für AP-Listen-Export (URL-Parameter-Spiegel, vgl. finance-core-accounts-payable). */
export function summarizeAccountsPayableFiltersForExport(f: AccountsPayableFilters): string {
  const parts: string[] = [];
  if (f.search) parts.push(`q=${JSON.stringify(f.search)}`);
  if (f.status) parts.push(`status=${f.status}`);
  if (f.openLiabilityOnly) parts.push("apOpen=1");
  if (f.dueSlice) parts.push(`apDueSlice=${f.dueSlice}`);
  if (f.agingBucket) parts.push(`apAging=${f.agingBucket}`);
  if (f.vendorId) parts.push(`vendorId=${f.vendorId}`);
  if (f.legalEntityId) parts.push(`legalEntityId=${f.legalEntityId}`);
  if (f.evaluationDate) parts.push(`asOf=${f.evaluationDate}`);
  if (f.limit != null) parts.push(`limit=${f.limit}`);
  return parts.length > 0 ? parts.join("; ") : "none";
}
