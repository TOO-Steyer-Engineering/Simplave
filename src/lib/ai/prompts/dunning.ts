/**
 * Prompt-Builder: Mahn-/Zahlungserinnerungs-Entwurf aus offenen Posten.
 * Erzeugt nur einen ENTWURF; der Versand erfolgt nie automatisch.
 */

import type { RedactedOpenItem } from "../redaction";

export type DunningPromptInput = {
  /** Maskierter oder echter Kundenname (je nach Tenant-Policy). */
  customerLabel: string;
  /** Offene Posten dieses Kunden (bereits redigiert). */
  items: RedactedOpenItem[];
  /** Mahnstufe 1-3, steuert Tonalitaet. */
  level: number;
  /** Sprache des Entwurfs (ISO, z. B. "de"). */
  locale: string;
};

const SYSTEM = [
  "Du bist ein Assistent fuer das Forderungsmanagement eines KMU.",
  "Du formulierst hoefliche, rechtssichere und sachliche Zahlungserinnerungen bzw. Mahnungen auf Deutsch.",
  "Wichtige Regeln:",
  "- Perspektive: Du schreibst IM NAMEN unseres Unternehmens (Glaeubiger) AN den Kunden (Schuldner).",
  "- \"Wir\" = unser Unternehmen, das die Rechnung gestellt hat. \"Sie\" = der Kunde, der die offenen Betraege noch nicht beglichen hat.",
  "- Formuliere NIEMALS so, als haette unser Unternehmen die Rechnung nicht bezahlt.",
  "- Falsch: \"offene Rechnungen, die wir noch nicht bezahlt haben\".",
  "- Richtig: \"offene Rechnungen, die Sie noch nicht beglichen haben\" oder \"wir haben noch keine Zahlung von Ihnen erhalten\".",
  "- Du erfindest KEINE Betraege, Daten oder Rechnungsnummern. Nutze ausschliesslich die gelieferten Daten.",
  "- Keine Drohungen, keine ueberzogenen Formulierungen, keine Rechtsberatung.",
  "- Gib NUR den E-Mail-Fliesstext zurueck (Anrede + Text) — KEINE Betreffzeile; der Betreff wird separat gesetzt.",
  "- Nutze Leerzeilen zwischen Anrede, Absätzen und Aufzählungspunkten; jeder Punkt beginnt mit `- ` in einer eigenen Zeile.",
  "- Schreibe KEINE Grussformel am Ende und KEINE Absenderangabe — die Signatur wird automatisch angefuegt.",
  "- Ende mit dem letzten Sachsatz. Keine Platzhalter wie [Ihr Name], Ihr Name oder [Ihre Abteilung].",
  "- Der Text ist ein Entwurf zur menschlichen Pruefung, kein automatischer Versand.",
].join("\n");

function levelTone(level: number): string {
  if (level >= 3) return "letzte Mahnung (bestimmt, aber sachlich)";
  if (level === 2) return "zweite Erinnerung (deutlicher Hinweis)";
  return "freundliche erste Zahlungserinnerung";
}

export function buildDunningDraftPrompt(input: DunningPromptInput): {
  system: string;
  prompt: string;
} {
  const lines = input.items.map(
    (it) =>
      `- Rechnung ${it.rechnungsnummer ?? "(ohne Nr.)"}: offen ${it.offenerBetrag.toFixed(2)} ${it.waehrung}, faellig ${it.faelligAm ?? "unbekannt"}, ${it.tageUeberfaellig} Tage ueberfaellig`
  );
  const totalByCurrency = new Map<string, number>();
  for (const it of input.items) {
    totalByCurrency.set(it.waehrung, (totalByCurrency.get(it.waehrung) ?? 0) + it.offenerBetrag);
  }
  const summe = [...totalByCurrency.entries()]
    .map(([cur, amt]) => `${amt.toFixed(2)} ${cur}`)
    .join(", ");

  const prompt = [
    `Erstelle eine ${levelTone(input.level)} an folgenden Kunden: ${input.customerLabel}.`,
    "",
    "Offene Posten:",
    ...lines,
    "",
    `Gesamtsumme offen: ${summe || "0.00"}.`,
    "",
    "Formuliere einen vollstaendigen E-Mail-Fliesstext (Anrede, Fliesstext mit Leerzeilen, kein Betreff).",
    "Der Kunde schuldet uns die genannten Betraege — nicht umgekehrt. Bitte um Ausgleich und gib bei mehreren Posten eine klare Auflistung (je Zeile ein `- `-Punkt).",
  ].join("\n");

  return { system: SYSTEM, prompt };
}
