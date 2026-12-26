/**
 * Kundenbestellung: Modell-Antwort (JSON, evtl. mit Code-Fences, deutschen Zahlen) in
 * `ExtractedCustomerOrder` überführen. Pure, testbar.
 */
import { extractJsonObject, parseAmount, parseDateISO } from "@/lib/finance/receipt-scan/parse";

import type { CustomerOrderLine, ExtractedCustomerOrder } from "./types";

function text(value: unknown, max = 200): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed ? trimmed.slice(0, max) : null;
}

function minor(value: unknown): number | null {
  const amount = parseAmount(value);
  return amount === null ? null : Math.round(amount * 100);
}

function quantity(value: unknown): number | null {
  const n = parseAmount(value);
  return n === null || n <= 0 ? null : Math.round(n * 1000) / 1000;
}

export function normalizeCustomerOrder(raw: unknown): ExtractedCustomerOrder {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawLines = Array.isArray(obj.lines) ? obj.lines : [];
  const lines: CustomerOrderLine[] = [];
  for (const entry of rawLines.slice(0, 200)) {
    if (!entry || typeof entry !== "object") continue;
    const l = entry as Record<string, unknown>;
    const description = text(l.description, 400) ?? text(l.text, 400);
    if (!description) continue;
    const qty = quantity(l.quantity);
    let unitPrice = minor(l.unitPrice);
    const lineTotal = minor(l.lineTotal);
    if (unitPrice === null && lineTotal !== null && qty) unitPrice = Math.round(lineTotal / qty);
    lines.push({
      position: text(l.position, 20),
      articleNumber: text(l.articleNumber, 80),
      description,
      quantity: qty,
      unit: text(l.unit, 20),
      unitPriceMinor: unitPrice,
      lineTotalMinor: lineTotal ?? (unitPrice !== null && qty ? Math.round(unitPrice * qty) : null),
    });
  }
  const currency = text(obj.currencyCode, 3)?.toUpperCase() ?? null;
  return {
    orderNumber: text(obj.orderNumber, 80),
    orderDate: parseDateISO(obj.orderDate),
    currencyCode: currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
    totalNetMinor: minor(obj.totalNet),
    lines,
  };
}

export function parseCustomerOrderModelOutput(output: string): ExtractedCustomerOrder {
  return normalizeCustomerOrder(extractJsonObject(output));
}

/**
 * Notbehelf ohne KI: Bestellnummer und -datum per Textsuche (z. B. „Bestellnummer: 4500123456“,
 * „Bestell-Nr. E18-4300340141“, „PO number“). Positionen bleiben leer.
 */
export function heuristicCustomerOrder(text: string): ExtractedCustomerOrder {
  const number =
    /(?:bestell(?:ung)?s?[\s-]*(?:nummer|nr\.?|no\.?)|purchase\s+order(?:\s+(?:no\.?|number))?|po\s*(?:no\.?|number|#))\s*[:#]?\s*([A-Z0-9][A-Z0-9_\-/.]{3,40})/i.exec(
      text,
    )?.[1] ?? null;
  const dateMatch =
    /(?:bestelldatum|datum|date|order\s+date)\s*[:]?\s*(\d{1,2}[./]\d{1,2}[./]\d{2,4}|\d{4}-\d{2}-\d{2})/i.exec(text)?.[1] ?? null;
  return {
    orderNumber: number ? number.replace(/[.,]$/, "") : null,
    orderDate: parseDateISO(dateMatch),
    currencyCode: null,
    totalNetMinor: null,
    lines: [],
  };
}
