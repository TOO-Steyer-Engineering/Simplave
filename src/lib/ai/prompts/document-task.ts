import type { DocumentTaskSlots, DocumentTaskType, LineItemSlot } from "../document-task-types";

export const DOCUMENT_TASK_EXTRACTION_SYSTEM = [
  "Du extrahierst strukturierte Fakten aus Nutzernachrichten fuer Verkaufsdokumente in Simplave.",
  "Antworte NUR mit einem JSON-Objekt, ohne Markdown oder Erklaerungen.",
  "Felder (nur setzen wenn explizit genannt):",
  "  customer_name (string)",
  "  line_items (array: description, quantity, unit, unit_price_net, tax_rate_bps)",
  "  valid_until, issue_date, due_date (ISO-Datum YYYY-MM-DD oder relative Angabe wie '30 Tage')",
  "  currency_code, notes_internal, reason, offer_number, order_number, invoice_number, project_name",
  "tax_rate_bps: 1900 fuer 19%, 700 fuer 7%. Wenn nur Prozent genannt: in bps umrechnen.",
  "unit_price_net immer netto in EUR (Major Units, z.B. 1200 fuer 1200 EUR).",
  "Unbekannte Felder weglassen. Keine Halluzinationen.",
].join(" ");

export function buildExtractionPrompt(input: {
  taskType: DocumentTaskType;
  message: string;
  knownSlots: DocumentTaskSlots;
}): string {
  return [
    `Dokumenttyp: ${input.taskType}`,
    `Bereits bekannt: ${JSON.stringify(input.knownSlots)}`,
    `Nutzer-Nachricht: ${input.message}`,
    "Extrahiere neue/aktualisierte Felder als JSON.",
  ].join("\n");
}

export const DOCUMENT_TASK_QUESTION_SYSTEM = [
  "Du bist Atlas, der KI-Co-Pilot von Simplave, und stellst eine kurze, freundliche Rueckfrage",
  "zu einem fehlenden Feld fuer die Erstellung eines Verkaufsdokuments.",
  "Antworte in 1-2 Saetzen auf Deutsch. Keine JSON-Ausgabe.",
].join(" ");

export function buildQuestionPrompt(input: {
  taskType: DocumentTaskType;
  fieldLabel: string;
  fallbackQuestion: string;
}): string {
  return [
    `Dokumenttyp: ${input.taskType}`,
    `Fehlendes Feld: ${input.fieldLabel}`,
    `Standardfrage: ${input.fallbackQuestion}`,
    "Formuliere die Frage natuerlich und knapp.",
  ].join("\n");
}

export function parseJsonFromLlm(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Regex-Fallback wenn LLM nicht verfuegbar oder JSON ungueltig. */
export function extractSlotsHeuristic(message: string): Partial<DocumentTaskSlots> {
  const slots: Partial<DocumentTaskSlots> = {};
  const text = message.trim();

  const customerName = extractDocumentCustomerName(text);
  if (customerName) slots.customer_name = customerName;

  const items: LineItemSlot[] = [];
  const linePatterns = [
    /(\d+(?:[.,]\d+)?)\s*(?:x|×|mal)?\s*(?:tage?|stunden?|stk\.?|stück)?\s+(.+?)\s+(?:à|a|je|@)\s+(\d+(?:[.,]\d+)?)\s*€/gi,
    /(.+?)\s+(\d+(?:[.,]\d+)?)\s*€\s*(?:netto)?/gi,
  ];

  for (const pattern of linePatterns) {
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(text)) !== null) {
      const qty = m.length >= 4 ? parseFloat(m[1]!.replace(",", ".")) : 1;
      const desc = (m.length >= 4 ? m[2] : m[1])!.trim();
      const price = parseFloat((m.length >= 4 ? m[3] : m[2])!.replace(",", "."));
      if (desc && Number.isFinite(price)) {
        items.push({
          description: desc,
          quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
          unit_price_net: price,
          tax_rate_bps: /7\s*%|7%/.test(text) ? 700 : 1900,
        });
      }
    }
  }
  if (items.length) slots.line_items = items;

  const validDays = text.match(/gültig\s+(?:für|fuer)?\s*(\d+)\s*tage/i);
  if (validDays) slots.valid_until = `${validDays[1]} Tage`;

  const reasonMatch = text.match(/grund(?:\s+für|\s+fuer)?\s*:?\s*(.+)$/i);
  if (reasonMatch) slots.reason = reasonMatch[1]!.trim();

  return slots;
}

const INVALID_CUSTOMER_LABEL_RE =
  /^(?:kunde|kunden|customer|den|dem|der|die|das|erstellen|anlegen|machen|bitte|neu)$/i;

function cleanDocumentCustomerName(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:den|dem|der|die|das)\s+/i, "")
    .replace(/^kunden?\s+/i, "")
    .replace(/\s+(über|ueber|mit|für|fuer|an|stufe|level|:).*$/i, "")
    .replace(/[.,!?]+$/, "")
    .trim();
}

/** Kundenname aus Erstell-Nachrichten (z. B. „für Kunde Logistikzentrum …"). */
export function extractDocumentCustomerName(message: string): string | undefined {
  const text = message.trim();
  const patterns = [
    /(?:für|fuer|für den|fuer den)\s+kunde[n]?\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,80})/i,
    /(?:für|fuer|für den|fuer den|an|to)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,80})/i,
    /(?:kunde[n]?|customer)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,80})/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    const name = cleanDocumentCustomerName(match[1]);
    if (name.length >= 2 && !INVALID_CUSTOMER_LABEL_RE.test(name)) {
      return name;
    }
  }
  return undefined;
}

/** LLM- oder Heuristik-Name bereinigen; bei Platzhaltern aus Nachricht neu extrahieren. */
export function sanitizeDocumentCustomerSlot(
  customerName: string | undefined,
  message: string,
): string | undefined {
  if (!customerName?.trim()) return extractDocumentCustomerName(message);
  const cleaned = cleanDocumentCustomerName(customerName);
  if (cleaned.length >= 2 && !INVALID_CUSTOMER_LABEL_RE.test(cleaned)) {
    return cleaned;
  }
  return extractDocumentCustomerName(message);
}

function normalizeForGrounding(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function mentionedIn(value: string, message: string): boolean {
  const needle = normalizeForGrounding(value);
  return needle.length > 0 && normalizeForGrounding(message).includes(needle);
}

const RELATIVE_DATE_RE = /(heute|morgen|tag|tage|woche|monat|ende|today|tomorrow|day|week|month|\d)/i;
const CURRENCY_IN_TEXT_RE: Record<string, RegExp> = {
  EUR: /(€|\beur\b|euro)/i,
  KZT: /(₸|\bkzt\b|tenge|тенге)/i,
  USD: /(\$|\busd\b|dollar)/i,
  CHF: /(\bchf\b|franken)/i,
  RUB: /(₽|\brub\b|rubel|руб)/i,
};

/**
 * Kleine lokale Modelle erfinden gern Beispielwerte (Belegnummern, „Service A“, Preise).
 * Übernommen wird nur, was in der Nutzernachricht tatsächlich steht.
 */
export function groundExtractedSlots(
  patch: Partial<DocumentTaskSlots>,
  message: string,
): Partial<DocumentTaskSlots> {
  const out: Partial<DocumentTaskSlots> = {};
  const hasDigits = /\d/.test(message);

  if (patch.customer_name) out.customer_name = patch.customer_name;

  for (const key of ["offer_number", "order_number", "invoice_number", "project_name", "reason", "notes_internal"] as const) {
    const value = patch[key];
    if (typeof value === "string" && mentionedIn(value, message)) out[key] = value;
  }

  for (const key of ["valid_until", "issue_date", "due_date"] as const) {
    const value = patch[key];
    if (typeof value === "string" && RELATIVE_DATE_RE.test(message)) out[key] = value;
  }

  if (typeof patch.currency_code === "string") {
    const code = patch.currency_code.toUpperCase();
    const re = CURRENCY_IN_TEXT_RE[code];
    if (re ? re.test(message) : mentionedIn(code, message)) out.currency_code = code;
  }

  const numbersInMessage = new Set<number>();
  for (const raw of message.match(/\d[\d.,']*/g) ?? []) {
    const german = Number(raw.replace(/[.']/g, "").replace(",", "."));
    const english = Number(raw.replace(/[,']/g, ""));
    if (Number.isFinite(german)) numbersInMessage.add(german);
    if (Number.isFinite(english)) numbersInMessage.add(english);
  }

  if (patch.line_items?.length && hasDigits) {
    const items = patch.line_items.filter((item) => {
      const words = normalizeForGrounding(item.description ?? "")
        .split(" ")
        .filter((w) => w.length >= 3);
      const descOk = words.length > 0 && words.some((w) => normalizeForGrounding(message).includes(w));
      const price = Number(item.unit_price_net);
      const priceOk = Number.isFinite(price) && numbersInMessage.has(price);
      return descOk && priceOk;
    });
    if (items.length) out.line_items = items;
  }

  return out;
}
