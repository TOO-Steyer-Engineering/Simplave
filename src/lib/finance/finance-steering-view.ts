/**
 * Finanz-Steuerung: Ansichtsmodi nach IA-Bereinigung (Ansatz 3).
 * `view` ist kein A2-Single-View-Vertragsfeld — nur UI-Routing innerhalb `/steering`.
 */

import { Routes } from "@/lib/routes";

export const FINANCE_STEERING_VIEW_PARAM = "view" as const;

export type FinanceSteeringViewMode = "analysis" | "stock" | "movement";

export const FINANCE_STEERING_VIEW_MODES: readonly FinanceSteeringViewMode[] = [
  "analysis",
  "stock",
  "movement",
] as const;

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

export function parseFinanceSteeringViewMode(
  sp: Record<string, string | string[] | undefined>,
): FinanceSteeringViewMode {
  const raw = getSingle(sp, FINANCE_STEERING_VIEW_PARAM).trim();
  if (raw === "stock" || raw === "movement") return raw;
  // Unbekannt / Legacy (modules, snapshot, …) → Default analysis
  return "analysis";
}

export function financeSteeringViewModeLabelKey(mode: FinanceSteeringViewMode): string {
  const map: Record<FinanceSteeringViewMode, string> = {
    analysis: "finance.steeringView.analysis",
    stock: "finance.steeringView.stock",
    movement: "finance.steeringView.movement",
  };
  return map[mode];
}

/** Baut Steuerungs-URL mit gewähltem Ansichtsmodus; übrige Query-Parameter bleiben erhalten. */
export function buildFinanceSteeringViewHref(
  view: FinanceSteeringViewMode,
  sp: Record<string, string | string[] | undefined>,
  basePath: string = Routes.finance.steering,
): string {
  const p = new URLSearchParams();
  for (const [key, val] of Object.entries(sp)) {
    if (key === FINANCE_STEERING_VIEW_PARAM) continue;
    if (typeof val === "string") p.set(key, val);
    else if (Array.isArray(val) && val[0]) p.set(key, val[0]);
  }
  if (view !== "analysis") {
    p.set(FINANCE_STEERING_VIEW_PARAM, view);
  }
  const qs = p.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
