/**
 * Redaction-/Datensparsamkeitsschicht fuer den KI-Assistenten.
 *
 * Dem Modell werden nur die fachlich noetigen, strukturierten Felder uebergeben.
 * Keine Roh-IDs, keine Bankdaten, keine internen Notizen. Optional koennen
 * Klarnamen maskiert werden (Tenant-Policy), sodass selbst bei lokalem Modell
 * nur minimale personenbezogene Daten verarbeitet werden.
 */

import type { OpenItemRow } from "@/lib/finance/open-items-service";

/** Maskiert einen Namen zu Initialen ("Mustermann GmbH" -> "M. G."). */
export function maskName(name: string | null): string {
  if (!name) return "(unbekannt)";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "(unbekannt)";
  return parts.map((p) => `${p[0]!.toUpperCase()}.`).join(" ");
}

function centsToAmount(cents: number): number {
  return Math.round(cents) / 100;
}

/** Strukturierte, minimierte Sicht auf einen offenen Posten fuer den Prompt. */
export type RedactedOpenItem = {
  rechnungsnummer: string | null;
  kunde: string;
  faelligAm: string | null;
  tageUeberfaellig: number;
  offenerBetrag: number;
  waehrung: string;
  status: string;
};

export type RedactionOptions = {
  /** Wenn true, werden Kundennamen zu Initialen maskiert. */
  maskCustomerNames: boolean;
};

export function redactOpenItem(row: OpenItemRow, options: RedactionOptions): RedactedOpenItem {
  return {
    rechnungsnummer: row.invoice_number,
    kunde: options.maskCustomerNames ? maskName(row.customer_name) : row.customer_name ?? "(unbekannt)",
    faelligAm: row.due_date,
    tageUeberfaellig: row.days_overdue,
    offenerBetrag: centsToAmount(row.open_amount_cents),
    waehrung: row.currency_code,
    status: row.receivables_status,
  };
}

export function redactOpenItems(
  rows: readonly OpenItemRow[],
  options: RedactionOptions
): RedactedOpenItem[] {
  return rows.map((r) => redactOpenItem(r, options));
}

/** Strukturierte, minimierte Sicht auf einen ueberfaelligen Meilenstein. */
export type RedactedOverdueMilestone = {
  projekt: string;
  meilenstein: string;
  faelligAm: string | null;
  tageUeberfaellig: number;
};

export function redactOverdueMilestone(
  input: {
    projectName: string | null;
    milestoneTitle: string;
    dueDate: string | null;
    daysOverdue: number;
  },
  options: RedactionOptions
): RedactedOverdueMilestone {
  return {
    projekt: options.maskCustomerNames ? maskName(input.projectName) : input.projectName ?? "(unbenannt)",
    meilenstein: input.milestoneTitle,
    faelligAm: input.dueDate,
    tageUeberfaellig: input.daysOverdue,
  };
}
