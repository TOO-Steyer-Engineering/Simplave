/**
 * Prompt-Builder: Versand-E-Mails für Rechnungen und Angebote.
 */

export type DocumentMailPromptInput = {
  customerLabel: string;
  documentType: "invoice" | "offer" | "order";
  documentNumber: string;
  amountLabel: string;
  dueOrValidLabel?: string;
  /**
   * Nächste Mahnstufe 1–3, abgeleitet aus bereits versendeten Mahnungen
   * (finance.dunning_notices, status='sent'). Nur für Rechnungen relevant;
   * fehlt sie, wird wie Stufe 1 formuliert.
   */
  dunningLevel?: number;
  locale: string;
};

/**
 * Version der Prompt-Formulierung. Wird im Audit-Snapshot festgehalten, damit
 * sich später zuordnen lässt, welcher Prompt einen Entwurf erzeugt hat.
 * Bei inhaltlichen Änderungen an SYSTEM oder den Prompt-Texten erhöhen.
 */
export const DOCUMENT_MAIL_PROMPT_VERSION = 3;

/** Klemmt die Stufe auf 1–3; fehlende oder unsinnige Werte gelten als Stufe 1. */
export function normalizeDunningLevel(level: number | null | undefined): number {
  if (typeof level !== "number" || !Number.isFinite(level)) return 1;
  return Math.min(3, Math.max(1, Math.floor(level)));
}

/** Tonalität je Mahnstufe — dieselbe Staffelung wie im Mahn-Prompt. */
function levelTone(level: number): string {
  if (level >= 3) return "letzte Mahnung (bestimmt, aber sachlich)";
  if (level === 2) return "zweite Erinnerung (deutlicher Hinweis)";
  return "freundliche Zahlungserinnerung";
}

/**
 * Zusatzregel ab Stufe 2.
 *
 * Das lokale 7B-Modell nimmt „letzte Mahnung" als Einladung, rechtliche
 * Schritte anzukündigen — beobachtet: „vor dem Wechsel zur juristischen
 * Verfolgung". Die allgemeine Regel „keine Drohungen" im System-Prompt genügt
 * dafür nicht, deshalb hier noch einmal ausdrücklich und in Stufennähe.
 */
const NO_LEGAL_THREAT_RULE =
  "Kuendige KEINE rechtlichen Schritte, kein Inkasso und keine Uebergabe an Anwaelte oder Gerichte an. Bleibe sachlich und bitte um Ausgleich.";

const SYSTEM = [
  "Du bist ein Assistent fuer das Forderungs- und Vertriebsmanagement eines KMU.",
  "Du formulierst hoefliche, sachliche E-Mails auf Deutsch.",
  "Regeln:",
  "- Perspektive: Du schreibst IM NAMEN unseres Unternehmens (Glaeubiger bzw. Absender) AN den Kunden.",
  "- \"Wir\" = unser Unternehmen. \"Sie\" = der Kunde.",
  "- Bei Zahlungserinnerungen/Mahnungen: der Kunde schuldet uns den Betrag. Formuliere NIEMALS so, als haette unser Unternehmen die Rechnung nicht bezahlt.",
  "- Falsch: \"offene Rechnungen, die wir noch nicht bezahlt haben\".",
  "- Richtig: \"offene Rechnungen, die Sie noch nicht beglichen haben\" oder \"wir haben noch keine Zahlung von Ihnen erhalten\".",
  "- Erfinde KEINE Betraege, Daten oder Nummern — nutze nur die gelieferten Daten.",
  "- Keine Rechtsberatung, keine Drohungen.",
  "- Gib NUR den E-Mail-Entwurf (Betreff + Anrede + Text), ohne Meta-Kommentare und ohne Abschluss.",
  "- Schreibe KEINE Grussformel am Ende und KEINE Absenderangabe — die Signatur wird automatisch angefuegt.",
  "- Ende mit dem letzten Sachsatz. Keine Platzhalter wie [Ihr Name], Ihr Name oder [Ihre Abteilung].",
  "- Der Text ist ein Entwurf zur menschlichen Pruefung.",
].join("\n");

export function buildDocumentMailDraftPrompt(input: DocumentMailPromptInput): {
  system: string;
  prompt: string;
} {
  if (input.documentType === "invoice") {
    const level = normalizeDunningLevel(input.dunningLevel);
    const prompt = [
      `Erstelle eine ${levelTone(level)} per E-Mail an ${input.customerLabel}.`,
      `Rechnung: ${input.documentNumber}`,
      `Offener Betrag: ${input.amountLabel}`,
      input.dueOrValidLabel ? `Faelligkeit: ${input.dueOrValidLabel}` : "",
      // Dem Modell die Stufe explizit nennen, damit der Ton nicht allein an
      // der Formulierung oben haengt.
      `Mahnstufe: ${level} von 3`,
      level > 1
        ? `Hinweis: Es wurden bereits ${level - 1} Mahnung(en) versendet. Beziehe dich darauf. ${NO_LEGAL_THREAT_RULE}`
        : "",
      "",
      "Der Kunde schuldet uns den offenen Betrag — nicht umgekehrt. Bitte um zeitnahen Ausgleich und verweise auf die Rechnungsnummer.",
    ]
      .filter(Boolean)
      .join("\n");
    return { system: SYSTEM, prompt };
  }

  if (input.documentType === "order") {
    const prompt = [
      `Erstelle eine E-Mail als Auftragsbestätigung an ${input.customerLabel}.`,
      `Auftragsnummer: ${input.documentNumber}`,
      `Auftragssumme: ${input.amountLabel}`,
      input.dueOrValidLabel ? `Auftragsdatum: ${input.dueOrValidLabel}` : "",
      "",
      "Bestätige den Auftragseingang, danke für den Auftrag und nenne die Auftragsnummer als Referenz.",
    ]
      .filter(Boolean)
      .join("\n");
    return { system: SYSTEM, prompt };
  }

  const prompt = [
    `Erstelle eine E-Mail zum Nachsenden/Follow-up eines Angebots an ${input.customerLabel}.`,
    `Angebotsnummer: ${input.documentNumber}`,
    `Angebotssumme: ${input.amountLabel}`,
    input.dueOrValidLabel ? `Gueltig bis: ${input.dueOrValidLabel}` : "",
    "",
    "Hoeflich nachfragen, ob Fragen bestehen, und zum Angebot einladen.",
  ]
    .filter(Boolean)
    .join("\n");

  return { system: SYSTEM, prompt };
}

export function buildInvoiceReminderSubject(
  documentNumber: string,
  customerName: string,
  dunningLevel?: number,
): string {
  const nr = documentNumber.trim() || "Rechnung";
  const name = customerName.trim() || "Kunde";
  const level = normalizeDunningLevel(dunningLevel);
  const label =
    level >= 3 ? "Letzte Mahnung" : level === 2 ? "2. Mahnung" : "Zahlungserinnerung";
  return `${label} – ${nr} – ${name}`;
}

export function buildOfferSendSubject(documentNumber: string, customerName: string): string {
  const nr = documentNumber.trim() || "Angebot";
  const name = customerName.trim() || "Kunde";
  return `Angebot ${nr} – ${name}`;
}

export function buildOrderConfirmationSubject(documentNumber: string, customerName: string): string {
  const nr = documentNumber.trim() || "Auftrag";
  const name = customerName.trim() || "Kunde";
  return `Auftragsbestätigung ${nr} – ${name}`;
}
