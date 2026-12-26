/**
 * KI-Belegscan: robuste Normalisierung der Modell-Antwort (pure, testbar).
 * Das Vision-Modell liefert JSON — aber mit möglichen Code-Fences, deutschen
 * Zahlen-/Datumsformaten oder fehlenden Feldern. Hier wird alles in das
 * strikte `ExtractedReceipt`-Format überführt.
 */

import {
  EXPENSE_CATEGORIES,
  type ExtractedReceipt,
  type ScanDocumentKind,
  type ScanField,
} from "./types";

/** Zieht das erste balancierte JSON-Objekt aus einem Modell-Output. */
export function extractJsonObject(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/giu, "").trim();
  const start = cleaned.indexOf("{");
  if (start < 0) throw new Error("no_json_found");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return JSON.parse(cleaned.slice(start, i + 1));
      }
    }
  }
  throw new Error("unbalanced_json");
}

function clampConfidence(value: unknown): number {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(n, 0), 1);
}

/** Parst Beträge inkl. deutscher Formate: "1.234,56" → 1234.56, "12,90 €" → 12.9 */
export function parseAmount(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== "string") return null;
  let s = raw.replace(/[^\d.,-]/gu, "").trim();
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) {
    // Deutsches Format: Punkt = Tausender, Komma = Dezimal
    s = s.replace(/\./gu, "").replace(",", ".");
  } else if (lastComma >= 0 && lastDot > lastComma) {
    // Englisches Format: Komma = Tausender
    s = s.replace(/,/gu, "");
  } else if (lastComma >= 0 && lastDot < 0) {
    s = s.replace(",", ".");
  }
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Parst Datumsangaben (ISO, DD.MM.YYYY, DD/MM/YYYY) → YYYY-MM-DD. */
export function parseDateISO(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/u.exec(s);
  if (iso) {
    const candidate = `${iso[1]}-${iso[2]}-${iso[3]}`;
    return isValidDate(candidate) ? candidate : null;
  }
  const de = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/u.exec(s);
  if (de) {
    const year = de[3].length === 2 ? `20${de[3]}` : de[3];
    const candidate = `${year}-${de[2].padStart(2, "0")}-${de[1].padStart(2, "0")}`;
    return isValidDate(candidate) ? candidate : null;
  }
  return null;
}

function isValidDate(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && iso === d.toISOString().slice(0, 10);
}

function toField<T>(
  raw: unknown,
  coerce: (value: unknown) => T | null
): ScanField<T> {
  if (raw && typeof raw === "object" && "value" in (raw as Record<string, unknown>)) {
    const obj = raw as { value?: unknown; confidence?: unknown };
    const value = coerce(obj.value);
    return { value, confidence: value === null ? 0 : clampConfidence(obj.confidence) };
  }
  // Modell hat den Rohwert ohne Konfidenz geliefert → konservativ bewerten.
  const value = coerce(raw);
  return { value, confidence: value === null ? 0 : 0.5 };
}

const coerceString = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s.length > 0 && s.toLowerCase() !== "null" && s.toLowerCase() !== "unknown" ? s : null;
};

const coerceKind = (v: unknown): ScanDocumentKind | null => {
  const s = coerceString(v)?.toLowerCase() ?? "";
  if (["expense", "receipt", "kassenbeleg", "quittung"].includes(s)) return "expense";
  if (["incoming_invoice", "invoice_in", "eingangsrechnung"].includes(s)) return "incoming_invoice";
  if (["outgoing_invoice", "invoice_out", "ausgangsrechnung"].includes(s)) return "outgoing_invoice";
  if (s === "other") return "other";
  return null;
};

const coerceCurrency = (v: unknown): string | null => {
  const s = coerceString(v)?.toUpperCase() ?? "";
  if (/^[A-Z]{3}$/u.test(s)) return s;
  if (s === "€" || s === "EURO") return "EUR";
  return null;
};

const coerceCategory = (v: unknown): string | null => {
  const s = coerceString(v)?.toLowerCase() ?? "";
  return (EXPENSE_CATEGORIES as readonly string[]).includes(s) ? s : null;
};

const coerceCardLast4 = (v: unknown): string | null => {
  if (typeof v === "number") {
    const s = String(v).replace(/\D/gu, "");
    return s.length === 4 ? s : s.slice(-4).length === 4 ? s.slice(-4) : null;
  }
  const s = coerceString(v)?.replace(/\D/gu, "") ?? "";
  if (s.length === 4) return s;
  const match = s.match(/(\d{4})\s*$/u);
  return match?.[1] ?? null;
};

/** Leere Extraktion für manuellen Belegscan (ohne KI). */
export function createEmptyExtractedReceipt(): ExtractedReceipt {
  const empty = <T>(value: T | null = null): ScanField<T> => ({ value, confidence: 0 });
  return {
    documentKind: empty("expense"),
    vendorName: empty(),
    vendorStreet: empty(),
    vendorCity: empty(),
    vendorCountry: empty(),
    creditCardLast4: empty(),
    documentNumber: empty(),
    documentDate: empty(),
    currencyCode: empty("EUR"),
    totalGross: empty(),
    totalNet: empty(),
    vatAmount: empty(),
    category: empty(),
    notes: null,
  };
}

/**
 * Normalisiert das rohe Modell-JSON in das strikte ExtractedReceipt-Format.
 * Fehlende/unbrauchbare Felder werden zu {value: null, confidence: 0} —
 * daraus entstehen später Rückfragen statt falscher Belege.
 */
export function normalizeExtracted(raw: unknown): ExtractedReceipt {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    documentKind: toField(obj.documentKind ?? obj.document_kind ?? obj.type, coerceKind),
    vendorName: toField(obj.vendorName ?? obj.vendor_name ?? obj.vendor ?? obj.merchant, coerceString),
    vendorStreet: toField(obj.vendorStreet ?? obj.vendor_street ?? obj.street ?? obj.address, coerceString),
    vendorCity: toField(obj.vendorCity ?? obj.vendor_city ?? obj.city, coerceString),
    vendorCountry: toField(obj.vendorCountry ?? obj.vendor_country ?? obj.country, coerceString),
    creditCardLast4: toField(
      obj.creditCardLast4 ?? obj.credit_card_last4 ?? obj.cardLast4 ?? obj.payment_card_last4,
      coerceCardLast4,
    ),
    documentNumber: toField(obj.documentNumber ?? obj.document_number ?? obj.invoiceNumber ?? obj.invoice_number, coerceString),
    documentDate: toField(obj.documentDate ?? obj.document_date ?? obj.date, parseDateISO),
    currencyCode: toField(obj.currencyCode ?? obj.currency_code ?? obj.currency, coerceCurrency),
    totalGross: toField(obj.totalGross ?? obj.total_gross ?? obj.total ?? obj.grossAmount, parseAmount),
    totalNet: toField(obj.totalNet ?? obj.total_net ?? obj.netAmount, parseAmount),
    vatAmount: toField(obj.vatAmount ?? obj.vat_amount ?? obj.tax, parseAmount),
    category: toField(obj.category, coerceCategory),
    notes: coerceString(obj.notes) ?? null,
  };
}
