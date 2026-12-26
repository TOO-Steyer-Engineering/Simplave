/**
 * Kundenbestellung ↔ Angebot: ordnet die Bestellpositionen den offenen Angebotspositionen zu.
 * Feste, nachvollziehbare Regeln (keine KI): gemeinsame Artikel-/Codewörter zählen stark,
 * gewöhnliche Wörter schwach, gleicher Einzelpreis gibt einen Bonus. Pure, testbar.
 */
import type { OfferSplitRow, OfferSplitSelection } from "@/lib/finance/offer-order-split";

import type { CustomerOrderLine, ExtractedCustomerOrder } from "./types";

export type CustomerOrderMatchStatus = "ok" | "price_diff" | "qty_diff" | "unverified";

export type CustomerOrderMatchRow = {
  offerItemId: string;
  poLineIndex: number;
  quantity: number;
  status: CustomerOrderMatchStatus;
  /** Bestellpreis minus Angebotspreis je Einheit (Minor), 0 bei gleichem Preis. */
  priceDeltaMinor: number;
  score: number;
};

export type CustomerOrderMatch = {
  rows: CustomerOrderMatchRow[];
  /** Bestellpositionen ohne passende offene Angebotsposition. */
  unmatched: number[];
  selection: OfferSplitSelection;
  /** Summe der Bestellung laut Dokument (oder Summe der Zeilen). */
  orderNetMinor: number | null;
};

const STOP = new Set([
  "und", "der", "die", "das", "für", "fur", "mit", "von", "the", "and", "for", "inkl", "incl", "pos",
  "stk", "stck", "psch", "pauschal", "std", "stunden", "eur",
]);

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOP.has(t));
}

/** Code-artige Wörter (Buchstaben und Ziffern gemischt, z. B. 170lmt005) wiegen dreifach. */
function weight(token: string): number {
  return /\d/.test(token) && /[a-z]/.test(token) ? 3 : /^\d{4,}$/.test(token) ? 2 : 1;
}

export function lineSimilarity(poText: string, offerText: string): number {
  const po = [...new Set(tokens(poText))];
  if (po.length === 0) return 0;
  const offer = new Set(tokens(offerText));
  let total = 0;
  let hit = 0;
  for (const t of po) {
    const w = weight(t);
    total += w;
    if (offer.has(t)) hit += w;
  }
  return total > 0 ? hit / total : 0;
}

const MIN_SCORE = 0.34;

function priceEqual(a: number | null, b: number): boolean {
  if (a === null) return false;
  return Math.abs(a - b) <= Math.max(1, Math.round(b * 0.005));
}

function poText(line: CustomerOrderLine): string {
  return [line.articleNumber, line.description].filter(Boolean).join(" ");
}

export function matchCustomerOrder(
  rows: readonly OfferSplitRow[],
  order: ExtractedCustomerOrder,
): CustomerOrderMatch {
  const open = rows.filter((r) => r.lineType === "item" && r.remaining > 1e-6);
  const candidates: { po: number; row: OfferSplitRow; score: number }[] = [];
  order.lines.forEach((line, po) => {
    for (const row of open) {
      let score = lineSimilarity(poText(line), row.title);
      if (priceEqual(line.unitPriceMinor, row.unitPriceMinor)) score += 0.25;
      if (score >= MIN_SCORE) candidates.push({ po, row, score });
    }
  });
  candidates.sort((a, b) => b.score - a.score);

  const usedPo = new Set<number>();
  const usedRow = new Set<string>();
  const result: CustomerOrderMatchRow[] = [];
  for (const c of candidates) {
    if (usedPo.has(c.po) || usedRow.has(c.row.id)) continue;
    usedPo.add(c.po);
    usedRow.add(c.row.id);
    const line = order.lines[c.po];
    const wanted = line.quantity ?? c.row.remaining;
    const quantity = Math.min(wanted, c.row.remaining);
    const priceDelta = line.unitPriceMinor === null ? 0 : line.unitPriceMinor - c.row.unitPriceMinor;
    const status: CustomerOrderMatchStatus =
      wanted > c.row.remaining + 1e-6 ? "qty_diff" : priceEqual(line.unitPriceMinor, c.row.unitPriceMinor) || line.unitPriceMinor === null ? "ok" : "price_diff";
    result.push({
      offerItemId: c.row.id,
      poLineIndex: c.po,
      quantity,
      status,
      priceDeltaMinor: status === "price_diff" ? priceDelta : 0,
      score: Math.round(c.score * 100) / 100,
    });
  }
  result.sort((a, b) => a.poLineIndex - b.poLineIndex);

  const lineSum = order.lines.reduce((sum, l) => sum + (l.lineTotalMinor ?? 0), 0);
  return {
    rows: result,
    unmatched: order.lines.map((_, i) => i).filter((i) => !usedPo.has(i)),
    selection: Object.fromEntries(result.map((r) => [r.offerItemId, r.quantity])),
    orderNetMinor: order.totalNetMinor ?? (lineSum > 0 ? lineSum : null),
  };
}

/** Code-artige Wörter einer Angebotsposition (z. B. 170LMT005, 410VR_001 → 410vr, 001 zählt nicht). */
function codeTokens(title: string): string[] {
  const raw = title.split(/[\s()/,;]+/).filter(Boolean);
  const out = new Set<string>();
  for (const word of raw) {
    const clean = word.replace(/[^A-Za-z0-9_.-]/g, "");
    if (clean.length >= 5 && /\d/.test(clean) && /[A-Za-z]/.test(clean)) out.add(clean.toLowerCase());
  }
  return [...out];
}

function germanAmount(minor: number): string {
  const value = (minor / 100).toFixed(2);
  const [int, dec] = value.split(".");
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${dec}`;
}

/**
 * Ohne KI: offene Angebotspositionen, deren Artikelcode im Text der Bestellung steht, gelten
 * als bestellt (volle offene Menge). Steht der Angebotspreis ebenfalls im Text, „stimmt“ er.
 * Daraus entstehen Bestellzeilen, damit Dialog und Abgleich wie mit KI arbeiten.
 */
export function matchCustomerOrderByText(
  rows: readonly OfferSplitRow[],
  text: string,
  base: ExtractedCustomerOrder,
): { order: ExtractedCustomerOrder; match: CustomerOrderMatch } {
  const haystack = text.toLowerCase();
  const compact = haystack.replace(/\s+/g, "");
  const lines: CustomerOrderLine[] = [];
  const result: CustomerOrderMatchRow[] = [];
  // Nur Codes, die genau eine Angebotsposition kennzeichnen (SA31_SA32 steht in vielen).
  const frequency = new Map<string, number>();
  for (const row of rows) {
    if (row.lineType !== "item") continue;
    for (const code of codeTokens(row.title)) frequency.set(code, (frequency.get(code) ?? 0) + 1);
  }
  for (const row of rows) {
    if (row.lineType !== "item" || row.remaining <= 1e-6) continue;
    const codes = codeTokens(row.title).filter((code) => frequency.get(code) === 1);
    if (codes.length === 0) continue;
    if (!codes.some((code) => haystack.includes(code) || compact.includes(code))) continue;
    const priceFound = compact.includes(germanAmount(row.unitPriceMinor).toLowerCase());
    lines.push({
      position: null,
      articleNumber: codes[0].toUpperCase(),
      description: row.title,
      quantity: row.remaining,
      unit: row.unit,
      unitPriceMinor: priceFound ? row.unitPriceMinor : null,
      lineTotalMinor: priceFound ? Math.round(row.unitPriceMinor * row.remaining) : null,
    });
    result.push({
      offerItemId: row.id,
      poLineIndex: lines.length - 1,
      quantity: row.remaining,
      status: priceFound ? "ok" : "unverified",
      priceDeltaMinor: 0,
      score: 1,
    });
  }
  const order: ExtractedCustomerOrder = { ...base, lines };
  return {
    order,
    match: {
      rows: result,
      unmatched: [],
      selection: Object.fromEntries(result.map((r) => [r.offerItemId, r.quantity])),
      orderNetMinor: base.totalNetMinor,
    },
  };
}
