/**
 * PLCA1-P1: Pure hour resolution — no heuristics (no implicit 8h/day).
 * Order: planned_hours on entry → type default_hours → uncovered.
 */

export type PlanningHoursResolved =
  | { kind: "resolved"; hours: number; source: "planned_hours" | "type_default_hours" }
  | { kind: "uncovered" };

export function resolvePlanningHoursForForecast(input: {
  plannedHours: number | null | undefined;
  typeDefaultHours: number | null | undefined;
}): PlanningHoursResolved {
  const ph = input.plannedHours;
  if (ph != null && Number.isFinite(ph)) {
    if (ph < 0) return { kind: "uncovered" };
    return { kind: "resolved", hours: ph, source: "planned_hours" };
  }
  const dh = input.typeDefaultHours;
  if (dh != null && Number.isFinite(dh)) {
    if (dh < 0) return { kind: "uncovered" };
    return { kind: "resolved", hours: dh, source: "type_default_hours" };
  }
  return { kind: "uncovered" };
}

/** Parse optional planned hours from UI/API; null/empty = no override. Rejects negative values. */
export function parsePlannedHoursInput(raw: unknown): number | null {
  if (raw == null) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) throw new Error("planned_hours invalid");
    if (raw < 0) throw new Error("planned_hours must be >= 0");
    return raw;
  }
  const s = String(raw).trim();
  if (!s) return null;
  const n = Number(s.replace(",", "."));
  if (!Number.isFinite(n)) throw new Error("planned_hours invalid");
  if (n < 0) throw new Error("planned_hours must be >= 0");
  return n;
}

export function parseDefaultHoursInput(raw: unknown): number | null {
  return parsePlannedHoursInput(raw);
}
