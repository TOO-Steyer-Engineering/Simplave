import type { FinanceCoreLineInput } from "@/lib/finance/finance-line-item-totals";

const DESCRIPTION_KEYS = new Set([
  "beschreibung",
  "description",
  "leistung",
  "positionstext",
  "text",
  "bezeichnung",
  "artikel",
]);
const QUANTITY_KEYS = new Set(["menge", "qty", "quantity", "anzahl"]);
/** Detailbeschreibung (Langtext) unter der Bezeichnung, optional. */
const DETAILS_KEYS = new Set(["details", "detail", "detailbeschreibung", "langtext", "beschreibunglang", "zusatztext"]);
const UNIT_KEYS = new Set(["einheit", "unit", "me", "masseinheit"]);
const PRICE_KEYS = new Set([
  "stuckpreis",
  "stueckpreis",
  "einzelpreis",
  "preis",
  "ep",
  "nettopreis",
  "unitprice",
  "preisnetto",
]);
const FOOTER_LABELS = new Set([
  "summe",
  "gesamt",
  "gesamtsumme",
  "zwischensumme",
  "netto",
  "brutto",
  "total",
  "subtotal",
]);

const MAX_LINES = 200;

export type OfferPositionImportResult =
  | { ok: true; lines: FinanceCoreLineInput[] }
  | { ok: false; error: "empty" | "no_header" | "invalid_row" | "too_many"; row?: number };

function headerKey(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}

export function parseOfferPositionAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  let raw = value.trim().replace(/\s/g, "").replace(/€/g, "");
  if (!raw) return null;
  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    raw = lastComma > lastDot ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/,/g, "");
  } else if (lastComma >= 0) {
    raw = raw.replace(",", ".");
  }
  const amount = Number(raw);
  return Number.isFinite(amount) ? amount : null;
}

function columnIndex(header: unknown[], keys: Set<string>): number {
  return header.findIndex((cell) => keys.has(headerKey(cell)));
}

export function parseOfferPositionSheet(rows: unknown[][]): OfferPositionImportResult {
  const headerAt = rows.findIndex((row) => row.some((cell) => DESCRIPTION_KEYS.has(headerKey(cell))));
  if (headerAt < 0) return { ok: false, error: "no_header" };
  const header = rows[headerAt] ?? [];
  const descriptionAt = columnIndex(header, DESCRIPTION_KEYS);
  const quantityAt = columnIndex(header, QUANTITY_KEYS);
  const unitAt = columnIndex(header, UNIT_KEYS);
  const priceAt = columnIndex(header, PRICE_KEYS);
  const detailsAt = columnIndex(header, DETAILS_KEYS);
  if (descriptionAt < 0 || priceAt < 0) return { ok: false, error: "no_header" };

  const lines: FinanceCoreLineInput[] = [];
  for (let index = headerAt + 1; index < rows.length; index += 1) {
    const row = rows[index] ?? [];
    const description = String(row[descriptionAt] ?? "").trim();
    if (!description) continue;
    if (FOOTER_LABELS.has(headerKey(description))) continue;
    const quantity = quantityAt >= 0 ? parseOfferPositionAmount(row[quantityAt]) : 1;
    const unitPriceNet = parseOfferPositionAmount(row[priceAt]);
    const unit = unitAt >= 0 ? String(row[unitAt] ?? "").trim() : "";
    const details = detailsAt >= 0 ? String(row[detailsAt] ?? "").trim() : "";
    // Zeile ohne Preis und Menge: Gliederung (Textzeile) statt Fehler.
    const priceCell = String(row[priceAt] ?? "").trim();
    const quantityCell = quantityAt >= 0 ? String(row[quantityAt] ?? "").trim() : "";
    if (!priceCell && !quantityCell) {
      lines.push({ lineType: "text", description, quantity: 0, unitPriceNet: 0 });
      if (lines.length > MAX_LINES) return { ok: false, error: "too_many" };
      continue;
    }
    if (quantity == null || quantity <= 0 || unitPriceNet == null || unitPriceNet < 0) {
      return { ok: false, error: "invalid_row", row: index + 1 };
    }
    lines.push({
      description,
      quantity,
      unit: unit || null,
      unitPriceNet,
      ...(details ? { details } : {}),
    });
    if (lines.length > MAX_LINES) return { ok: false, error: "too_many" };
  }
  if (!lines.some((line) => (line.lineType ?? "item") === "item")) return { ok: false, error: "empty" };
  return { ok: true, lines };
}
