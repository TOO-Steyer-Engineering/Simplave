/**
 * Klassische OCR-Feldheuristik (kein LLM): Tesseract-Rohtext → ExtractedReceipt.
 */

import { createEmptyExtractedReceipt, parseAmount, parseDateISO } from "./parse";
import type { ExtractedReceipt, ScanField } from "./types";

const OCR_HIT = 0.75;

const SUM_LINE = /\b(summe|gesamt(?:betrag)?|total|brutto|endbetrag)\b/iu;
const VAT_LINE = /\b(mwst|m\.?\s*w\.?\s*st|ust|umsatzsteuer|vat|tax)\b/iu;
const SKIP_VENDOR =
  /\b(datum|date|beleg(?:nr|nummer)?|rechnungs?n(?:r|ummer)|invoice|summe|gesamt|total|brutto|mwst|ust|karte|card|kasse|quittung)\b/iu;

function hit<T>(value: T): ScanField<T> {
  return { value, confidence: OCR_HIT };
}

function lineDate(line: string): string | null {
  const iso = parseDateISO(line);
  if (iso) return iso;
  const token = line.match(/\b(\d{1,2}[./]\d{1,2}[./]\d{2,4}|\d{4}-\d{2}-\d{2})\b/u);
  return token ? parseDateISO(token[1]) : null;
}

function lineAmount(line: string): number | null {
  return parseAmount(line);
}

function detectCurrency(text: string): string | null {
  if (/€|\bEUR\b|\bEURO\b/iu.test(text)) return "EUR";
  if (/\bCHF\b/iu.test(text)) return "CHF";
  if (/\bUSD\b|\$/u.test(text)) return "USD";
  if (/\bGBP\b|£/u.test(text)) return "GBP";
  return null;
}

function detectDocumentNumber(text: string): string | null {
  const match = text.match(
    /(?:beleg(?:nr|nummer)?|rechnungs?n(?:r|ummer)?|invoice(?:\s*no\.?)?|re(?:ch)?|nr)\s*[:.#\s-]*([A-Z0-9][-A-Z0-9/]{1,24})/iu,
  );
  return match?.[1]?.toUpperCase() ?? null;
}

function detectCardLast4(text: string): string | null {
  const starred = text.match(/\*{3,}\s*(\d{4})\b/u);
  if (starred) return starred[1];
  const labeled = text.match(/\b(?:karte|card|karten?nr\.?)\b[^\d]{0,24}(\d{4})\b/iu);
  return labeled?.[1] ?? null;
}

function isMostlyAmount(line: string): boolean {
  const amount = lineAmount(line);
  if (amount === null) return false;
  const stripped = line.replace(/[^\p{L}\d]/gu, "");
  return stripped.length > 0 && stripped.replace(/\d/gu, "").length <= 3;
}

function pickVendor(lines: string[]): string | null {
  for (const line of lines.slice(0, 8)) {
    if (line.length < 3) continue;
    if (lineDate(line)) continue;
    if (isMostlyAmount(line)) continue;
    if (SKIP_VENDOR.test(line)) continue;
    return line;
  }
  return null;
}

function pickGross(lines: string[]): number | null {
  for (const line of lines) {
    if (!SUM_LINE.test(line) || VAT_LINE.test(line)) continue;
    const amount = lineAmount(line);
    if (amount !== null) return amount;
  }
  let best: number | null = null;
  for (const line of lines) {
    if (VAT_LINE.test(line)) continue;
    const amount = lineAmount(line);
    if (amount === null) continue;
    if (best === null || amount > best) best = amount;
  }
  return best;
}

export function parseOcrText(text: string): ExtractedReceipt {
  const result = createEmptyExtractedReceipt();
  const raw = text.replace(/\r/gu, "").trim();
  if (!raw) return result;

  const lines = raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  let date: string | null = null;
  for (const line of lines) {
    date = lineDate(line);
    if (date) break;
  }
  const gross = pickGross(lines);
  const currency = detectCurrency(raw) ?? (gross !== null ? "EUR" : null);
  const documentNumber = detectDocumentNumber(raw);
  const vendorName = pickVendor(lines);
  const creditCardLast4 = detectCardLast4(raw);

  return {
    ...result,
    vendorName: vendorName ? hit(vendorName) : result.vendorName,
    creditCardLast4: creditCardLast4 ? hit(creditCardLast4) : result.creditCardLast4,
    documentNumber: documentNumber ? hit(documentNumber) : result.documentNumber,
    documentDate: date ? hit(date) : result.documentDate,
    currencyCode: currency ? hit(currency) : result.currencyCode,
    totalGross: gross !== null ? hit(gross) : result.totalGross,
  };
}
