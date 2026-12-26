/** Line net/tax/gross in minor units. Rates come from the tenant's tax profile — never a hardcoded 19 %. */

/** Zeilenart: Position mit Preis oder Gliederung ohne Preis (zählt nicht in die Summe). */
export const FINANCE_LINE_TYPES = ["item", "heading", "text", "spacer", "subtotal"] as const;
export type FinanceLineType = (typeof FINANCE_LINE_TYPES)[number];

export function isFinanceLineType(value: unknown): value is FinanceLineType {
  return typeof value === "string" && (FINANCE_LINE_TYPES as readonly string[]).includes(value);
}

export type FinanceCoreLineInput = {
  /** Fehlt: normale Position. */
  lineType?: FinanceLineType;
  description: string;
  /** Detailbeschreibung (Langtext) unter der Bezeichnung; leer = keine. */
  details?: string | null;
  quantity: number;
  unit?: string | null;
  /** Major currency units (e.g. 100.50). */
  unitPriceNet: number;
  /**
   * Steuersatz aus dem Firmenprofil (finance_plus.tax_rates.id). Fehlt er, gilt bei neuen
   * Positionen der Vorschlag für den Kunden, bei bestehenden der bisherige Satz.
   */
  taxRateId?: string | null;
  /** Nur Altmodell (finance_invoice_items): Satz in Basispunkten. */
  taxRateBps?: number | null;
};

export type LineItemAmountInput = {
  quantity: number;
  unitPriceMinor: number;
  /** Basis points, e.g. 1900 = 19 %. Omitted or null → 0. */
  taxRateBps?: number | null;
};

export function normalizeTaxRateBps(taxRateBps: number | null | undefined): number {
  if (taxRateBps == null || !Number.isFinite(taxRateBps)) return 0;
  return Math.max(0, Math.round(taxRateBps));
}

export function lineNetMinor(input: LineItemAmountInput): number {
  const qty = Number(input.quantity);
  const price = Number(input.unitPriceMinor);
  if (!Number.isFinite(qty) || !Number.isFinite(price)) return 0;
  return Math.round(qty * price);
}

export function lineTaxMinor(input: LineItemAmountInput): number {
  const bps = normalizeTaxRateBps(input.taxRateBps);
  return Math.round((lineNetMinor(input) * bps) / 10_000);
}

export function sumDocumentLineTotals(lines: LineItemAmountInput[]): {
  netMinor: number;
  taxMinor: number;
  grossMinor: number;
} {
  let netMinor = 0;
  let taxMinor = 0;
  for (const line of lines) {
    netMinor += lineNetMinor(line);
    taxMinor += lineTaxMinor(line);
  }
  return { netMinor, taxMinor, grossMinor: netMinor + taxMinor };
}

export function headerNetMatchesLines(
  headerNetMinor: number,
  lines: LineItemAmountInput[],
): boolean {
  return Number(headerNetMinor) === sumDocumentLineTotals(lines).netMinor;
}

export const OFFER_LINE_EDITABLE_STATUSES = new Set(["draft", "request"]);
export const INVOICE_LINE_EDITABLE_STATUSES = new Set(["draft"]);
export const ORDER_LINE_EDITABLE_STATUSES = new Set(["open"]);

export function offerLinesAreEditable(status: string): boolean {
  return OFFER_LINE_EDITABLE_STATUSES.has(status);
}

export function invoiceLinesAreEditable(status: string): boolean {
  return INVOICE_LINE_EDITABLE_STATUSES.has(status);
}

export function orderLinesAreEditable(status: string): boolean {
  return ORDER_LINE_EDITABLE_STATUSES.has(status);
}

/**
 * Zwischensummen: Summe der Positionen seit der letzten Überschrift oder Zwischensumme.
 * Liefert je Index einer Zwischensummen-Zeile den Betrag; Positionsnummern zählen nur Positionen.
 */
export function lineStructure(lines: { lineType?: FinanceLineType | null; netMinor: number }[]): {
  subtotals: Map<number, number>;
  numbers: Map<number, number>;
} {
  const subtotals = new Map<number, number>();
  const numbers = new Map<number, number>();
  let running = 0;
  let no = 0;
  lines.forEach((line, index) => {
    const type = line.lineType ?? "item";
    if (type === "item") {
      running += line.netMinor;
      numbers.set(index, ++no);
    } else if (type === "heading") {
      running = 0;
    } else if (type === "subtotal") {
      subtotals.set(index, running);
      running = 0;
    }
  });
  return { subtotals, numbers };
}
