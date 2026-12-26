/**
 * Prompt-Builder: modulübergreifende Tageszusammenfassung für das Dashboard.
 * Erzeugt eine interne, sachliche Lageübersicht (Entwurf) über Projekte,
 * Finanzen (nur wenn berechtigt), Personal und Planung. Kein Außenversand.
 */

export type DailySummaryProjects = {
  activeCount: number;
  overdueOpenMilestones: number;
  pendingInvoiceApprovals: number;
};

export type DailySummaryFinance = {
  openInvoiceCount: number;
  overdueInvoiceCount: number;
  openDunningCount: number;
  dunningEligibleCount: number;
};

export type DailySummaryHr = {
  activeEmployees: number;
  openPayrollPeriods: number;
  expiringQualifications: number;
  pendingOnboardings: number;
};

export type DailySummaryPromptInput = {
  /** Stichtag (YYYY-MM-DD). */
  asOf: string;
  /** Wenn false, werden keinerlei Finanz-/Kostenthemen einbezogen (Berechtigung). */
  includeFinance: boolean;
  projects: DailySummaryProjects | null;
  finance: DailySummaryFinance | null;
  hr: DailySummaryHr | null;
};

const SYSTEM = [
  "Du bist ein Management-Assistent für ein KMU-ERP.",
  "Du erstellst eine prägnante, sachliche interne Tageszusammenfassung auf Deutsch.",
  "Wichtige Regeln:",
  "- Nutze ausschließlich die gelieferten Kennzahlen; erfinde keine Projekte, Beträge oder Termine.",
  "- Struktur: kurze Lage-Einschätzung, dann gegliedert nach Bereichen (Projekte, Finanzen, Personal, Planung), dann die wichtigsten offenen Punkte für heute.",
  "- Wenn zu einem Bereich keine Daten geliefert wurden, lasse ihn weg (nicht erwähnen).",
  "- Erwähne Finanz-/Kostenthemen nur, wenn entsprechende Daten geliefert wurden.",
  "- Maximal sachlich, keine Schuldzuweisungen. Ausgabe ist ein Entwurf zur menschlichen Prüfung.",
  "- Gib nur die Zusammenfassung zurück, ohne Meta-Kommentare.",
  "- Höchstens 8 kurze Sätze oder Aufzählungspunkte. Nur Fakten aus den gelieferten Kennzahlen.",
  "- Keine Wiederholung der Rohzahlen als Fließtext, wenn sie schon in der Liste stehen — verdichte.",
].join("\n");

export function buildDailySummaryPrompt(input: DailySummaryPromptInput): {
  system: string;
  prompt: string;
} {
  const lines: string[] = [`Stichtag: ${input.asOf}.`, ""];

  if (input.projects) {
    lines.push("Bereich Projekte:");
    lines.push(`- Aktive Projekte: ${input.projects.activeCount}`);
    lines.push(`- Überfällige offene Meilensteine: ${input.projects.overdueOpenMilestones}`);
    lines.push(`- Ausstehende Rechnungsfreigaben (Projektachse): ${input.projects.pendingInvoiceApprovals}`);
    lines.push("");
  }

  if (input.includeFinance && input.finance) {
    lines.push("Bereich Finanzen:");
    lines.push(`- Offene Rechnungen: ${input.finance.openInvoiceCount}`);
    lines.push(`- Davon überfällig: ${input.finance.overdueInvoiceCount}`);
    lines.push(`- Offene Mahnungen: ${input.finance.openDunningCount}`);
    lines.push(`- Mahnfähige Fälle: ${input.finance.dunningEligibleCount}`);
    lines.push("");
  }

  if (input.hr) {
    lines.push("Bereich Personal:");
    lines.push(`- Aktive Mitarbeiter: ${input.hr.activeEmployees}`);
    lines.push(`- Offene Abrechnungsperioden: ${input.hr.openPayrollPeriods}`);
    lines.push(`- Ablaufende Qualifikationen: ${input.hr.expiringQualifications}`);
    lines.push(`- Laufende Onboardings: ${input.hr.pendingOnboardings}`);
    lines.push("");
  }

  lines.push(
    "Erstelle eine interne Tageszusammenfassung mit kurzer Lage-Einschätzung und einer priorisierten Liste der wichtigsten offenen Punkte für heute."
  );

  return { system: SYSTEM, prompt: lines.join("\n") };
}
