import type { FinanceRowAiContext } from "@/lib/finance/finance-row-ai-context";

/**
 * Mahnung/Zahlungserinnerung, auch mit Tippfehlern („zahlungserrinnerung“), „in Verzug“
 * und englisch/russisch. Kein \b um Umlaute (JS-\b kennt nur ASCII).
 */
const ZAHLUNGSERINNERUNG_RE = /zahlungs?\s*-?\s*er+in+e?r+ung/i;
const DUNNING_RE =
  /\b(mahnung|mahn\w*|payment\s+reminder|dunning)\b|zahlungs?\s*-?\s*er+in+e?r+ung|\b(?:in|im)\s+(?:zahlungs)?verzug\b|\bzahlungsverzug\b|напоминани\w*\s+об?\s+оплат/i;

/** Nachricht spricht von Mahnung/Zahlungserinnerung/Verzug (auch mit Tippfehlern). */
export function hasDunningCue(message: string): boolean {
  return DUNNING_RE.test(message);
}

/** Satzanfang „Atinel ist mit einer Rechnung in Verzug“ → „Atinel“. */
const LEADING_SUBJECT_RE =
  /^([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9.&\-]*(?:\s+[A-ZÄÖÜ0-9][A-Za-zÄÖÜäöüß0-9.&\-]*){0,4})\s+(?:ist|sind|hat|haben|zahlt|schuldet)\b/;
const NOT_A_CUSTOMER_RE =
  /^(?:es|das|der|die|wer|was|welcher|welche|welches|wie|wieviele|alle|keine|ich|wir|er|sie|man|kunde|kunden|rechnung|rechnungen|bitte|hier|da|dies|diese|dieser|mahnung|mahnungen|zahlungserinnerung|zahlungserinnerungen)$/i;

const CUSTOMER_PATTERNS = [
  /^([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{4,80}?)\s+bitte\b/i,
  /(?:für|fuer|für den|fuer den|an|to)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})/i,
  /(?:kunde[n]?|customer)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})/i,
];

export type DunningIntentKind = "query" | "create";

export type DunningIntent = {
  kind: DunningIntentKind;
  level?: number;
  customerName?: string;
  customerId?: string;
};

const DUNNING_QUERY_RE =
  /\b(welche|was|wie\s+viele|liste|zeig|offen(?:e|en|er)?|priorit|dringend(?:e|en|er)?|warteschlange|übersicht|uebersicht|höchste|hoechste|oberste|längste|laengste|älteste|aelteste|zuerst|dran|ausstehend(?:e|en|er)?)\b/i;

const DUNNING_CREATE_RE =
  /\b(schreib|schreibe|erstell|erzeuge|verfass|formulier|sende|mach|leg\s+an|mail)\b|(?:vorbereit|vrbereit|bereit\w*)/i;

function cleanCustomerName(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:den|dem|der|die|das)\s+/i, "")
    .replace(/^kunden?\s+/i, "")
    .replace(/\s+(über|ueber|mit|stufe|level|:).*$/i, "")
    .replace(/[.,!?]+$/, "")
    .trim();
}

export function extractCustomerNameFromMessage(message: string): string | undefined {
  const text = message.trim();
  const leading = text.match(LEADING_SUBJECT_RE);
  if (leading?.[1] && hasDunningCue(text)) {
    const name = cleanCustomerName(leading[1]);
    const firstWord = name.split(/\s+/)[0] ?? "";
    if (name.length >= 2 && !NOT_A_CUSTOMER_RE.test(name) && !NOT_A_CUSTOMER_RE.test(firstWord)) return name;
  }
  for (const pattern of CUSTOMER_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const name = cleanCustomerName(match[1]);
      if (name.length >= 2) return name;
    }
  }
  return undefined;
}

export function extractDunningLevel(message: string): number | undefined {
  const lower = message.toLowerCase();
  if (/\bletzte\s+mahnung\b/.test(lower)) return 3;
  const mahnstufe = lower.match(/\bmahnstufe\s*([123])\b/);
  if (mahnstufe) return Number.parseInt(mahnstufe[1]!, 10);
  const stufe = lower.match(/\bstufe\s*([123])\b/);
  if (stufe) return Number.parseInt(stufe[1]!, 10);
  const numbered = lower.match(/\b([123])\.\s*mahnung\b/);
  if (numbered) return Number.parseInt(numbered[1]!, 10);
  if (ZAHLUNGSERINNERUNG_RE.test(lower)) return 1;
  return undefined;
}

export function extractCustomerNameFromPageContext(
  ctx: FinanceRowAiContext,
): string | undefined {
  const customerLine = ctx.breakdownLines.find((line) =>
    /^(kunde|customer|debitor|rechnungsempfänger)/i.test(line.label.trim()),
  );
  if (customerLine?.value && customerLine.value.trim() !== "—") {
    return customerLine.value.trim();
  }
  return undefined;
}

function resolveDunningIntentKind(text: string, customerName?: string): DunningIntentKind {
  const hasCreateVerb = DUNNING_CREATE_RE.test(text);
  const hasQueryCue = DUNNING_QUERY_RE.test(text);
  if (hasQueryCue && !hasCreateVerb) return "query";
  if (hasCreateVerb && customerName) return "create";
  if (customerName && extractDunningLevel(text) != null) return "create";
  if (customerName && hasCreateVerb) return "create";
  if (customerName && /\b(bitte|mail|vorbereit|vrbereit)\b/i.test(text)) return "create";
  if (hasQueryCue) return "query";
  return "query";
}

/** Erkennt Mahnungs-Intent in einer Nutzernachricht (reine Heuristik, kein LLM). */
export function detectDunningIntent(message: string): DunningIntent | null {
  const text = message.trim();
  if (!text || !DUNNING_RE.test(text)) return null;
  const customerName = extractCustomerNameFromMessage(text);
  return {
    kind: resolveDunningIntentKind(text, customerName),
    level: extractDunningLevel(text),
    customerName,
  };
}
