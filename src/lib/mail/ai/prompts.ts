import type { MailAiContext } from "./context-assembler";

/**
 * Prompts fuer die Mail-KI (lokales LLM). Deutsch als Default;
 * das Modell folgt der Sprache des Nutzers/der E-Mail.
 */

export const MAIL_SYSTEM_PROMPT = [
  "Du bist der E-Mail-Assistent von Simplave und laeufst vollstaendig lokal —",
  "keine Daten verlassen das System.",
  "Unter GESCHAEFTSKONTEXT stehen RLS-gefilterte Mandantendaten (verknuepfte",
  "Kunden, Projekte, Rechnungen, Thread-Verlauf). Nutze AUSSCHLIESSLICH diese",
  "Fakten fuer datenbezogene Aussagen und erfinde nichts dazu.",
  "Schreibe geschaeftlich-professionell, klar und ohne Floskeln.",
].join(" ");

export function contextBlock(context: MailAiContext | null): string {
  if (!context) return "";
  return `\n\nGESCHAEFTSKONTEXT (JSON):\n${JSON.stringify(context, null, 1).slice(0, 8000)}`;
}

export type ComposeAction =
  | "write"
  | "improve"
  | "shorten"
  | "translate_de"
  | "translate_en"
  | "translate"
  | "formal"
  | "friendly";

export function composePrompt(action: ComposeAction, draft: string, instruction?: string | null): string {
  const base: Record<ComposeAction, string> = {
    write: "Schreibe eine vollstaendige, versandfertige E-Mail nach folgender Anweisung.",
    improve:
      "Verbessere den folgenden E-Mail-Entwurf: klarere Formulierung, korrekte Grammatik und Rechtschreibung, gleicher Inhalt und gleiche Sprache.",
    shorten: "Kuerze den folgenden E-Mail-Entwurf auf das Wesentliche, gleicher Ton und gleiche Sprache.",
    translate_de: "Uebersetze die folgende E-Mail vollstaendig ins Deutsche (geschaeftlicher Ton).",
    translate_en: "Uebersetze die folgende E-Mail vollstaendig ins Englische (geschaeftlicher Ton).",
    translate:
      "Uebersetze die folgende E-Mail vollstaendig in die in der Anweisung genannte Zielsprache (geschaeftlicher Ton).",
    formal: "Formuliere den folgenden E-Mail-Entwurf formeller (Sie-Form, geschaeftlich), gleiche Sprache.",
    friendly: "Formuliere den folgenden E-Mail-Entwurf freundlicher und nahbarer, gleiche Sprache.",
  };
  return [
    base[action],
    "Gib NUR den fertigen E-Mail-Text zurueck (ohne Betreff, ohne Anfuehrungszeichen, ohne Erklaerungen).",
    instruction ? `Zusaetzliche Anweisung: ${instruction}` : "",
    "\n---\n",
    draft,
  ]
    .filter(Boolean)
    .join("\n");
}

export function summarizePrompt(mail: {
  subject: string;
  from?: string | null;
  body: string;
}): string {
  return [
    "Fasse die folgende E-Mail kompakt zusammen:",
    "1-2 Saetze Kernaussage, dann Stichpunkte zu offenen Punkten/Fragen.",
    "Antworte in der Sprache der E-Mail. Nichts erfinden.",
    "\n---\n",
    `Betreff: ${mail.subject}`,
    mail.from ? `Von: ${mail.from}` : "",
    "",
    mail.body,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export const MAIL_SUMMARIZE_SYSTEM = [
  "Du bist der E-Mail-Assistent von Simplave und laeufst vollstaendig lokal.",
  "Fasse knapp und sachlich zusammen. Erfinde nichts.",
].join(" ");

export const MAIL_TRANSLATE_SYSTEM = [
  "Du bist ein Uebersetzer fuer E-Mails und laeufst vollstaendig lokal.",
  "Uebersetze jedes Array-Element. Erfinde nichts, keine Wortneuschoepfungen, kein HTML.",
  "Nicht die Ausgangssprache wiederholen.",
].join(" ");

/** JSON-Schema fuer strukturierte Extraktion (Ollama `format`). */
export const EXTRACT_JSON_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          due: { type: ["string", "null"] },
        },
        required: ["title"],
      },
    },
    appointments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          subject: { type: "string" },
          when: { type: ["string", "null"] },
          attendees: { type: "array", items: { type: "string" } },
        },
        required: ["subject"],
      },
    },
    contacts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          email: { type: ["string", "null"] },
          phone: { type: ["string", "null"] },
          company: { type: ["string", "null"] },
        },
        required: ["name"],
      },
    },
    risks: { type: "array", items: { type: "string" } },
    next_steps: { type: "array", items: { type: "string" } },
  },
  required: ["tasks", "appointments", "contacts", "risks", "next_steps"],
} as const;

export function extractPrompt(): string {
  return [
    "Analysiere die E-Mail im Kontext und extrahiere strukturiert:",
    "erkennbare Aufgaben (tasks), Terminvorschlaege (appointments),",
    "neue Ansprechpartner (contacts), Risiken (risks) und empfohlene",
    "naechste Schritte (next_steps). Nur tatsaechlich Erwaehntes, nichts erfinden.",
    "Leere Arrays, wenn nichts erkennbar ist. Antworte als JSON.",
  ].join(" ");
}

const TRANSLATE_HTML_MAX_CHARS = 12000;

export const TRANSLATE_SEGMENTS_JSON_SCHEMA = {
  type: "object",
  properties: {
    t: { type: "array", items: { type: "string" } },
  },
  required: ["t"],
} as const;

export function translateHtmlPrompt(targetLang: string, html: string): string {
  const truncated = html.slice(0, TRANSLATE_HTML_MAX_CHARS);
  return [
    `Uebersetze den sichtbaren Text der folgenden E-Mail ins ${targetLang} (geschaeftlicher Ton).`,
    "Uebersetze NUR Textknoten; HTML-Tags, Attribute, cid-Bilder und die Struktur bleiben unveraendert.",
    "Fuege keine neuen Tags, Scripts oder Event-Handler hinzu.",
    "Gib NUR das uebersetzte HTML zurueck (ohne Erklaerungen, ohne Markdown).",
    "\n---\n",
    truncated,
  ].join("\n");
}

export function translateSegmentsPrompt(targetLang: string, segments: string[]): string {
  return [
    `Uebersetze jedes Element in t ins ${targetLang} (geschaeftlicher Ton).`,
    `Genau ${segments.length} Elemente, gleiche Reihenfolge.`,
    "Daten, Uhrzeiten, URLs und Eigennamen bleiben. Nicht die Ausgangssprache zurueckgeben.",
    "Uebersetze Ankertexte von Links (z.B. click here, Website, Ваш заказ).",
    "Kehre die Bedeutung nicht um (Wartung bleibt Wartung, Abbestellen bleibt Abbestellen).",
    'Antwort nur als JSON: {"t":["..."]}.',
    "\n---\n",
    JSON.stringify({ t: segments }),
  ].join("\n");
}

/** JSON-Schema fuer Ablege-Vorschlaege (Ollama `format`). */
export const FILE_SUGGEST_JSON_SCHEMA = {
  type: "object",
  properties: {
    folderId: { type: ["string", "null"] },
    tagNames: { type: "array", items: { type: "string" } },
    entityLinks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          entityType: { type: "string" },
          entityId: { type: "string" },
          confidence: { type: "number" },
        },
        required: ["entityType", "entityId", "confidence"],
      },
    },
    confidence: { type: "number" },
    reason: { type: "string" },
  },
  required: ["folderId", "tagNames", "entityLinks", "confidence", "reason"],
} as const;

export function fileSuggestPrompt(): string {
  return [
    "Schlage vor, wo die E-Mail abgelegt werden soll: Zielordner, Tags und Verknuepfungen",
    "(Kunde, Projekt, Beleg) anhand des GESCHAEFTSKONTEXT (JSON).",
    "Waehle folderId, tagNames und entityLinks AUSSCHLIESSLICH aus den im Kontext",
    "aufgefuehrten IDs und Namen — nichts erfinden.",
    "Schlage Papierkorb, Spam oder Entwuerfe niemals als Zielordner vor.",
    "reason: genau ein Satz in der Sprache der E-Mail, der die Empfehlung begruendet.",
    "Antworte als JSON.",
  ].join(" ");
}
