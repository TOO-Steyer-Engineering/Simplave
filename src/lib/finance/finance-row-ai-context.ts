/**
 * Strukturierter Zeilenkontext für KI-Erklärungen in Finance-Vergleichsansichten.
 * Enthält nur sichtbare Tabellendaten — keine Roh-UUIDs.
 */

import type { AfcBreakdownLine } from "@/lib/finance/actual-families-row-breakdown";
import type { BvaBreakdownLine } from "@/lib/finance/budget-vs-actual-row-breakdown";
import type { PlanBudgetLineWithLabels } from "@/lib/finance/plan-budget-lines-service";

export type FinanceRowAiView = "budget_vs_actual" | "actual_families" | "plan_budget";

export type FinanceRowAiBreakdownLine = {
  label: string;
  value: string;
};

export type FinanceRowAiContext = {
  view: FinanceRowAiView;
  rowLabel: string;
  periodHint?: string;
  mode?: string;
  scenarioName?: string;
  breakdownLines: FinanceRowAiBreakdownLine[];
};

const VIEW_LABELS: Record<FinanceRowAiView, string> = {
  budget_vs_actual: "Budget vs. Ist",
  actual_families: "Ist-Familien (nebeneinander)",
  plan_budget: "Plan / Budget",
};

const MAX_BREAKDOWN_LINES = 40;
const MAX_LINE_VALUE_CHARS = 500;
const MAX_CONTEXT_CHARS = 3_500;

function trimLineValue(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= MAX_LINE_VALUE_CHARS) return trimmed;
  return `${trimmed.slice(0, MAX_LINE_VALUE_CHARS - 1)}…`;
}

export function breakdownLinesFromBvaOrAfc(
  lines: Array<BvaBreakdownLine | AfcBreakdownLine>,
): FinanceRowAiBreakdownLine[] {
  return lines
    .filter((line) => !line.sectionHeader)
    .slice(0, MAX_BREAKDOWN_LINES)
    .map((line) => ({
      label: line.label.trim(),
      value: trimLineValue(line.noteBlock ? line.value : line.value.trim() || "—"),
    }))
    .filter((line) => line.label.length > 0);
}

export function buildPlanBudgetRowAiContext(input: {
  row: PlanBudgetLineWithLabels;
  formattedAmount: string;
  periodLabel: string;
  bvaModeLabel?: string;
}): FinanceRowAiContext {
  const { row, formattedAmount, periodLabel, bvaModeLabel } = input;
  const lines: FinanceRowAiBreakdownLine[] = [
    { label: "Periode", value: periodLabel },
    { label: "Rechtsträger", value: row.legal_entity_name?.trim() || "—" },
    { label: "Projekt", value: row.project_label?.trim() || "—" },
    { label: "Kostenstelle", value: row.cost_center_label?.trim() || "—" },
    { label: "Planbetrag", value: `${formattedAmount} ${row.currency_code}` },
  ];
  if (row.scenario_name?.trim()) {
    lines.unshift({ label: "Planversion", value: row.scenario_name.trim() });
  }
  if (bvaModeLabel?.trim()) {
    lines.push({ label: "Ist-Vergleichsmodus", value: bvaModeLabel.trim() });
  }
  if (row.notes?.trim()) {
    lines.push({ label: "Bemerkung", value: trimLineValue(row.notes.trim()) });
  }

  const rowLabel = [
    row.project_label?.trim(),
    row.currency_code,
    periodLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    view: "plan_budget",
    rowLabel: rowLabel || periodLabel,
    periodHint: periodLabel,
    scenarioName: row.scenario_name?.trim() || undefined,
    breakdownLines: lines,
  };
}

export function formatFinanceRowContextBlock(ctx: FinanceRowAiContext): string {
  const header = [`Ansicht: ${VIEW_LABELS[ctx.view]}`, `Zeile: ${ctx.rowLabel}`];
  if (ctx.periodHint?.trim()) header.push(`Zeitraum: ${ctx.periodHint.trim()}`);
  if (ctx.scenarioName?.trim()) header.push(`Planversion: ${ctx.scenarioName.trim()}`);
  if (ctx.mode?.trim()) header.push(`Ist-Modus: ${ctx.mode.trim()}`);

  const detailLines = ctx.breakdownLines.map((line) => {
    if (line.value && line.value !== "—") {
      return `- ${line.label}: ${line.value}`;
    }
    return `- ${line.label}`;
  });

  const block = [...header, "", "Zahlen und Kontext:", ...detailLines].join("\n");
  if (block.length <= MAX_CONTEXT_CHARS) return block;
  return `${block.slice(0, MAX_CONTEXT_CHARS)}\n\n[Hinweis: Kontext gekürzt.]`;
}

function isNonEmptyString(value: unknown, maxLen: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLen;
}

function isBreakdownLine(value: unknown): value is FinanceRowAiBreakdownLine {
  if (!value || typeof value !== "object") return false;
  const line = value as FinanceRowAiBreakdownLine;
  return (
    isNonEmptyString(line.label, 200) &&
    typeof line.value === "string" &&
    line.value.length <= MAX_LINE_VALUE_CHARS
  );
}

/** Validiert pageContext aus dem Chat-API-Body (Client → Server). */
export function parseFinanceRowAiContext(input: unknown): FinanceRowAiContext | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<FinanceRowAiContext>;
  if (
    raw.view !== "budget_vs_actual" &&
    raw.view !== "actual_families" &&
    raw.view !== "plan_budget"
  ) {
    return null;
  }
  if (!isNonEmptyString(raw.rowLabel, 300)) return null;
  if (!Array.isArray(raw.breakdownLines) || raw.breakdownLines.length === 0) return null;
  if (raw.breakdownLines.length > MAX_BREAKDOWN_LINES) return null;
  if (!raw.breakdownLines.every(isBreakdownLine)) return null;

  return {
    view: raw.view,
    rowLabel: raw.rowLabel.trim(),
    periodHint: isNonEmptyString(raw.periodHint, 120) ? raw.periodHint.trim() : undefined,
    mode: isNonEmptyString(raw.mode, 80) ? raw.mode.trim() : undefined,
    scenarioName: isNonEmptyString(raw.scenarioName, 120) ? raw.scenarioName.trim() : undefined,
    breakdownLines: raw.breakdownLines.map((line) => ({
      label: line.label.trim(),
      value: line.value.trim(),
    })),
  };
}
