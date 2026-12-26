import type { AtlasLlmIntentPayload } from "@/lib/ai/atlas-intent-types";

export const ATLAS_INTENT_CLASSIFIER_SYSTEM = [
  "Du klassifizierst Nutzernachrichten für Atlas, den KI-Assistenten eines Unternehmens-Leitstands (Simplave).",
  "Antworte NUR mit einem JSON-Objekt, ohne Markdown oder Erklärungen.",
  "",
  "Intents:",
  "- research: Status abfragen, Listen, Prioritäten, offene/ausstehende/überfällige Posten (KEIN Erstellen)",
  "- document_create: Angebot, Auftrag, Rechnung oder Gutschrift NEU erstellen/anlegen",
  "- dunning_create: Mahnung/Zahlungserinnerung für einen Kunden verfassen oder senden",
  "- contact_lookup: Telefon/E-Mail/Kontakt einer bestimmten Person oder Firma suchen",
  "- contact_directory: Welche Firmen/Kunden haben Kontaktdaten (Liste/Übersicht)",
  "- navigation: Wo finde ich eine Einstellung/Funktion im System",
  "- module_help: Wie bediene ich ein Modul (Schritte), ohne Datenliste",
  "- general_chat: Erklärung, Smalltalk, unklare Frage ohne ERP-Aktion",
  "",
  "Domains (nur bei research, Array): projects, offers, orders, deliveries, invoices, dunning, credit_notes, procurement, hr, files, crm, tasks, notes, mail, calendar, inventory, documents, receipt_scan, overview",
  "",
  "Regeln:",
  "- Sprache ist beliebig (Deutsch, Englisch, Russisch, Kasachisch, Ukrainisch, Spanisch, …) — semantisch klassifizieren",
  "- Fragen nach offen/ausstehend/dringend/überfällig/pending/urgent/outstanding = research, NICHT document_create",
  "- „möchte wissen“, „show me“, „есть ли“, „какие“ ohne Erstell-Verben = research",
  "- Bei Zweifel research statt document_create",
  "- Verzug, Zahlungserinnerung, Mahnung oder eine Mail zu einer bestehenden Rechnung = dunning_create, NIE document_create",
  "- customer_name nur bei create-Intents, wenn explizit genannt",
  "- contact_query: Suchbegriff bei contact_lookup (Firmen-/Personenname)",
  "",
  "JSON-Schema:",
  '{ "intent": "...", "domains": ["..."], "document_type": "offer|invoice|order|credit_note|null",',
  '  "customer_name": "string|null", "dunning_level": 1|2|3|null, "contact_query": "string|null", "confidence": 0.0-1.0 }',
].join("\n");

const FEW_SHOT = [
  { user: "offene mahnungen oder rechnungen", out: { intent: "research", domains: ["dunning", "invoices"], confidence: 0.95 } },
  { user: "are there any urgent dunnings?", out: { intent: "research", domains: ["dunning"], confidence: 0.95 } },
  { user: "есть ли просроченные счета", out: { intent: "research", domains: ["invoices", "dunning"], confidence: 0.9 } },
  { user: "Erstelle Rechnung für Müller GmbH", out: { intent: "document_create", document_type: "invoice", customer_name: "Müller GmbH", confidence: 0.95 } },
  { user: "create an offer for Nordbau", out: { intent: "document_create", document_type: "offer", customer_name: "Nordbau", confidence: 0.95 } },
  { user: "Telefonnummer von Schmidt & Partner", out: { intent: "contact_lookup", contact_query: "Schmidt & Partner", confidence: 0.9 } },
  { user: "welche firmen haben kontaktdaten", out: { intent: "contact_directory", confidence: 0.9 } },
  { user: "Wo stelle ich die Sprache ein?", out: { intent: "navigation", confidence: 0.9 } },
  { user: "Mahnung Stufe 2 für ACME Corp", out: { intent: "dunning_create", customer_name: "ACME Corp", dunning_level: 2, confidence: 0.95 } },
  { user: "Nordbau ist mit einer Rechnung in Verzug, schreib mir eine Mail mit Zahlungserinnerung", out: { intent: "dunning_create", customer_name: "Nordbau", dunning_level: 1, confidence: 0.95 } },
  { user: "was is mit müller offen?", out: { intent: "research", domains: ["invoices", "dunning"], confidence: 0.85 } },
  { user: "kannst mal gucken wer noch zahlen muss", out: { intent: "research", domains: ["dunning", "invoices"], confidence: 0.85 } },
  { user: "mach mal ne rechnung für schulze", out: { intent: "document_create", document_type: "invoice", customer_name: "Schulze", confidence: 0.9 } },
  { user: "brauch die nummer vom meier", out: { intent: "contact_lookup", contact_query: "Meier", confidence: 0.85 } },
  { user: "wie viele angebote laufen grad?", out: { intent: "research", domains: ["offers"], confidence: 0.9 } },
  { user: "welche gutschriften ham wir?", out: { intent: "research", domains: ["credit_notes"], confidence: 0.9 } },
];

export function buildAtlasIntentClassifierPrompt(
  message: string,
  options?: { activeDocumentTask?: boolean },
): string {
  const examples = FEW_SHOT.map(
    (row) => `Nutzer: ${row.user}\nJSON: ${JSON.stringify(row.out)}`,
  ).join("\n\n");
  const context = options?.activeDocumentTask
    ? "Kontext: Ein Dokument-Erstellungsdialog läuft bereits. Nur bei klarer Themenwechsel-Frage (Status, Liste, Navigation) von document_create wegklassifizieren. Kurze Antworten (Kundenname, Datum, Betrag) = document_create."
    : "";
  return [`Beispiele:\n${examples}`, context, `Nutzer: ${message}`, "JSON:"].filter(Boolean).join("\n\n");
}

export function parseAtlasIntentFromLlm(text: string): AtlasLlmIntentPayload | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    if (typeof parsed.intent !== "string") return null;
    return parsed as unknown as AtlasLlmIntentPayload;
  } catch {
    return null;
  }
}
