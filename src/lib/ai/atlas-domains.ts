/**
 * Atlas: Domänen-Erkennung für proaktive Recherche im Chat.
 * Heuristik ohne LLM — entscheidet, welche Mandantendaten geladen werden.
 */

export type AtlasDomain =
  | "overview"
  | "projects"
  | "offers"
  | "orders"
  | "deliveries"
  | "invoices"
  | "dunning"
  | "credit_notes"
  | "procurement"
  | "hr"
  | "files"
  | "crm"
  | "tasks"
  | "notes"
  | "mail"
  | "calendar"
  | "inventory"
  | "documents"
  | "receipt_scan";

const OVERVIEW_RE =
  /(übersicht|uebersicht|überblick|ueberblick|status|cockpit|dashboard|gesamt|vollumfänglich|vollumfaenglich|alles|gesamtbild|was\s+steht\s+an)/i;

export const ATLAS_QUERY_RE =
  /\b(welche|was|wie\s+viele|liste|zeig|offen(?:e|en|er)?|ausstehend(?:e|en|er)?|dringend(?:e|en|er)?|dringlich(?:e|en|er)?|warteschlange|höchste|hoechste|oberste|längste|laengste|älteste|aelteste|zuerst|dran|pending|priorit|steht\s+an|haben\s+wir|ueberfaellig(?:e|en|er)?|unbezahlt(?:e|en|er)?|fällig(?:e|en)?|faellig(?:e|en)?|nich(?:t)?\s+bezahlt)\b|übersicht|uebersicht|überfällig(?:e|en|er)?/i;

const ATLAS_CREATE_RE =
  /\b(schreib|schreibe|erstell|erzeuge|verfass|formulier|sende|mach|leg\s+an|bereit|anleg|vorbereit|generier)\b/i;

const PROJECT_RE = /(projekt|projekte|meilenstein|baustelle|vorhaben)/i;
const OFFER_RE = /(angebot|angebote|offerte|quote|kostenvoranschlag)/i;
const ORDER_RE = /(aufträge|auftraege|auftrag|auftrags|bestellung|bestellungen|\borders?\b)/i;
const DELIVERY_RE = /(lieferschein|lieferung|lieferungen|delivery|versand)/i;
const INVOICE_RE =
  /(rechnung|rechnungen|invoice|offene?\s+post|forderung|debitor|zahlungseingang)/i;
const DUNNING_RE = /(mahnung|mahnungen|zahlungserinnerung|dunning|inkasso|collections)/i;
const CREDIT_NOTE_RE = /(gutschrift|gutschriften|credit\s*note|storno)/i;
const PROCUREMENT_RE =
  /(einkauf|lieferant|lieferanten|kreditor|verbindlichkeit|verbindlichkeiten|accounts\s*payable|kreditoren|eingangsrechnung)/i;
const HR_RE = /(mitarbeiter|mitarbeitende|personal|lohn|gehalt|payroll|employee|belegschaft|\bhr\b)/i;
const FILES_RE =
  /(dateiablage|freigabe|freigaben|geteilt|wer sieht|zugriff auf|shared\s+by\s+me|meine dateien)/i;
const CRM_RE = /(lead|leads|pipeline|opportunity|opportunities|verkaufschance|crm)/i;
const TASKS_RE = /(aufgabe|aufgaben|\btasks?\b|todo|to-dos?)/i;
const NOTES_RE = /(notiz|notizen|notizbuch|\bnotes?\b)/i;
const MAIL_RE = /(posteingang|postfach|e-?mails?|ungelesen)/i;
const CALENDAR_RE = /(kalender|termin|termine|einsatzplan)/i;
const INVENTORY_RE = /(lager|bestand|artikel|inventur|umlagerung)/i;
const DOCUMENTS_RE = /(dokumentenplattform|dokumentenablage)/i;
const RECEIPT_SCAN_RE = /(belegscan|beleg\s*scannen|ocr)/i;
const FINANCE_BROAD_RE = /(finanz|finance|umsatz|cash|liquidität|liquiditaet)/i;

/** Ohne `files` und `hr`: die Übersicht bleibt der operative Kern. */
const ALL_OPERATIONAL: AtlasDomain[] = [
  "projects",
  "offers",
  "orders",
  "deliveries",
  "invoices",
  "dunning",
  "credit_notes",
  "procurement",
];

export function resolveAtlasDomains(userText: string): Set<AtlasDomain> {
  const domains = new Set<AtlasDomain>();
  const text = userText.trim();
  if (!text) return domains;

  if (PROJECT_RE.test(text)) domains.add("projects");
  if (OFFER_RE.test(text)) domains.add("offers");
  if (ORDER_RE.test(text) && !PROCUREMENT_RE.test(text)) domains.add("orders");
  if (DELIVERY_RE.test(text)) domains.add("deliveries");
  if (INVOICE_RE.test(text)) domains.add("invoices");
  if (DUNNING_RE.test(text)) domains.add("dunning");
  if (CREDIT_NOTE_RE.test(text)) domains.add("credit_notes");
  if (PROCUREMENT_RE.test(text)) domains.add("procurement");
  if (HR_RE.test(text)) domains.add("hr");
  if (FILES_RE.test(text)) domains.add("files");
  if (CRM_RE.test(text)) domains.add("crm");
  if (TASKS_RE.test(text) && !NOTES_RE.test(text)) domains.add("tasks");
  if (NOTES_RE.test(text)) domains.add("notes");
  if (MAIL_RE.test(text) && !CALENDAR_RE.test(text)) domains.add("mail");
  if (CALENDAR_RE.test(text)) domains.add("calendar");
  if (INVENTORY_RE.test(text)) domains.add("inventory");
  if (DOCUMENTS_RE.test(text)) domains.add("documents");
  if (RECEIPT_SCAN_RE.test(text)) domains.add("receipt_scan");
  if (FINANCE_BROAD_RE.test(text)) {
    domains.add("invoices");
    domains.add("dunning");
  }

  if (OVERVIEW_RE.test(text) || (domains.size === 0 && ATLAS_QUERY_RE.test(text))) {
    domains.add("overview");
  }

  return domains;
}

export function domainsToLoad(domains: Set<AtlasDomain>): AtlasDomain[] {
  if (domains.has("overview")) return ["overview", ...ALL_OPERATIONAL];
  const list = [...domains].filter((d) => d !== "overview");
  return list.length > 0 ? list : ["overview", ...ALL_OPERATIONAL];
}

export type AtlasResearchIntent = {
  domains: AtlasDomain[];
};

/** Reine Status-/Recherche-Anfrage (kein Erstell-Auftrag). */
export function detectAtlasResearchIntent(message: string): AtlasResearchIntent | null {
  const text = message.trim();
  if (!text) return null;

  const hasQuery = ATLAS_QUERY_RE.test(text) || OVERVIEW_RE.test(text);
  const hasCreate = ATLAS_CREATE_RE.test(text);
  const domains = resolveAtlasDomains(text);

  const isDocumentCreate =
    hasCreate &&
    /\b(angebot|auftrag|rechnung|gutschrift|offerte|invoice|order|credit)\b/i.test(text);
  const isDunningCreate = hasCreate && DUNNING_RE.test(text);

  if (isDocumentCreate || isDunningCreate) return null;

  if (hasQuery && !hasCreate) {
    return { domains: domainsToLoad(domains) };
  }

  if (domains.size > 0 && !hasCreate && /\?/.test(text)) {
    return { domains: domainsToLoad(domains) };
  }

  if (domains.has("overview") && !hasCreate) {
    return { domains: domainsToLoad(new Set(["overview"])) };
  }

  if (/\b(möchte|mochte|will)\s+(wissen|sehen|prüfen|pruefen|checken|erfahren)\b/i.test(text) && !hasCreate) {
    return { domains: domainsToLoad(domains.size > 0 ? domains : new Set(["overview"])) };
  }

  if (domains.size > 0 && !hasCreate && hasQuery) {
    return { domains: domainsToLoad(domains) };
  }

  return null;
}

/** @deprecated Nutze resolveAtlasDomains — Kompatibilität für chat-context-sections Tests */
export function resolveChatContextSections(userText: string): {
  projects: boolean;
  finance: boolean;
  dunning: boolean;
  hr: boolean;
  offers: boolean;
  orders: boolean;
  deliveries: boolean;
  invoices: boolean;
  procurement: boolean;
  overview: boolean;
} {
  const d = resolveAtlasDomains(userText);
  return {
    projects: d.has("projects") || d.has("overview"),
    finance: d.has("invoices") || d.has("dunning") || FINANCE_BROAD_RE.test(userText),
    dunning: d.has("dunning") || d.has("overview"),
    hr: d.has("hr") || d.has("overview"),
    offers: d.has("offers") || d.has("overview"),
    orders: d.has("orders") || d.has("overview"),
    deliveries: d.has("deliveries") || d.has("overview"),
    invoices: d.has("invoices") || d.has("overview"),
    procurement: d.has("procurement") || d.has("overview"),
    overview: d.has("overview"),
  };
}
