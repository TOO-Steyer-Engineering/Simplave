/**
 * Eingeschränkte Auswertungen — keine freie SQL-Ad-hoc-Sprache.
 */

export type AtlasAnalyticsKind = "open_invoices_count" | "overdue_count" | "open_tasks_count";

export type AtlasAnalyticsIntent = {
  kind: AtlasAnalyticsKind;
};

const PATTERNS: { kind: AtlasAnalyticsKind; re: RegExp }[] = [
  { kind: "overdue_count", re: /wie\s+viele\s+.*(überfällig|ueberfaellig|overdue)/i },
  { kind: "open_invoices_count", re: /wie\s+viele\s+.*(rechnungen|invoices).*(offen|ausstehend)/i },
  { kind: "open_tasks_count", re: /wie\s+viele\s+.*(aufgaben|tasks).*(offen)/i },
];

export function detectAtlasAnalyticsIntent(message: string): AtlasAnalyticsIntent | null {
  const text = message.trim();
  for (const row of PATTERNS) {
    if (row.re.test(text)) return { kind: row.kind };
  }
  return null;
}

export function formatAnalyticsAnswer(kind: AtlasAnalyticsKind, count: number): string {
  switch (kind) {
    case "overdue_count":
      return `Überfällig im geladenen Ausschnitt: ${count}.`;
    case "open_invoices_count":
      return `Offene Rechnungen im geladenen Ausschnitt: ${count}.`;
    case "open_tasks_count":
      return `Offene Aufgaben im geladenen Ausschnitt: ${count}.`;
  }
}
