/**
 * Prompt-Builder: Risiko-/Verzugs-Zusammenfassung fuer Projekte.
 * Erzeugt eine interne Management-Zusammenfassung (Entwurf), keinen Aussenversand.
 */

import type { RedactedOverdueMilestone } from "../redaction";

export type ProjectRiskPromptInput = {
  overdueMilestones: RedactedOverdueMilestone[];
  /** Stichtag (YYYY-MM-DD). */
  asOf: string;
};

const SYSTEM = [
  "Du bist ein Projekt-Controlling-Assistent fuer ein KMU.",
  "Du erstellst praegnante, sachliche interne Zusammenfassungen zu Projektverzuegen auf Deutsch.",
  "Wichtige Regeln:",
  "- Nutze ausschliesslich die gelieferten Daten; erfinde keine Projekte, Termine oder Zahlen.",
  "- Struktur: kurze Lage-Einschaetzung, dann priorisierte Liste der kritischsten Verzuege, dann konkrete naechste Schritte.",
  "- Maximal sachlich, keine Schuldzuweisungen. Ausgabe ist ein Entwurf zur menschlichen Pruefung.",
  "- Gib nur die Zusammenfassung zurueck, ohne Meta-Kommentare.",
].join("\n");

export function buildProjectRiskPrompt(input: ProjectRiskPromptInput): {
  system: string;
  prompt: string;
} {
  const sorted = [...input.overdueMilestones].sort(
    (a, b) => b.tageUeberfaellig - a.tageUeberfaellig
  );
  const lines = sorted.map(
    (m) =>
      `- Projekt "${m.projekt}": Meilenstein "${m.meilenstein}", faellig ${m.faelligAm ?? "unbekannt"}, ${m.tageUeberfaellig} Tage ueberfaellig`
  );

  const prompt = [
    `Stichtag: ${input.asOf}.`,
    `Anzahl ueberfaelliger, offener Meilensteine: ${sorted.length}.`,
    "",
    "Ueberfaellige Meilensteine:",
    ...(lines.length > 0 ? lines : ["(keine)"]),
    "",
    "Erstelle eine interne Zusammenfassung der Projektverzuege mit Priorisierung und empfohlenen naechsten Schritten.",
  ].join("\n");

  return { system: SYSTEM, prompt };
}
