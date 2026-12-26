/**
 * FPBF1 — Lesen und Aggregation kanonischer Plan-/Budget-Zeilen.
 * Schreibpfad primär über Server Actions (Finance); diese Datei bündelt Queries für spätere Consumer.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { periodStartToYearMonth } from "@/lib/finance/month-picker-options";

export type PlanBudgetLineRow = {
  id: string;
  tenant_id: string;
  scenario_id: string;
  period_start: string;
  legal_entity_id: string;
  project_id: string | null;
  cost_center_id: string | null;
  plan_amount_minor: number;
  currency_code: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PlanBudgetLineWithLabels = PlanBudgetLineRow & {
  legal_entity_name: string | null;
  project_label: string | null;
  cost_center_label: string | null;
  scenario_name: string | null;
};

function buildLabel(code: string | null | undefined, name: string | null | undefined): string | null {
  const parts = [code, name].filter((x) => x != null && String(x).trim() !== "");
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Summiert Planbeträge je Währung für ein Projekt (read-only, z. B. Projects-Hook). Nur Default-Szenario (FBSL1). */
export async function aggregatePlanBudgetByProject(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  scenarioId: string
): Promise<{ currency_code: string; sum_minor: bigint }[]> {
  const { data, error } = await supabase
    .from("finance_plan_budget_lines")
    .select("currency_code, plan_amount_minor")
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId)
    .eq("scenario_id", scenarioId);
  if (error) throw error;

  const byCur = new Map<string, bigint>();
  for (const row of data ?? []) {
    const cur = row.currency_code as string;
    const minor = BigInt(Math.trunc(Number(row.plan_amount_minor)));
    byCur.set(cur, (byCur.get(cur) ?? BigInt(0)) + minor);
  }
  return [...byCur.entries()].map(([currency_code, sum_minor]) => ({ currency_code, sum_minor }));
}

export async function listPlanBudgetLinesForTenant(
  supabase: SupabaseClient,
  tenantId: string,
  filters: {
    scenarioId: string;
    projectId?: string;
    periodStart?: string;
    periodEndExclusive?: string;
  },
): Promise<PlanBudgetLineWithLabels[]> {
  let q = supabase
    .from("finance_plan_budget_lines")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("scenario_id", filters.scenarioId)
    .order("period_start", { ascending: false })
    .order("created_at", { ascending: false });

  if (filters?.projectId) {
    q = q.eq("project_id", filters.projectId);
  }
  if (filters.periodStart && filters.periodEndExclusive) {
    q = q.gte("period_start", filters.periodStart).lt("period_start", filters.periodEndExclusive);
  }

  const { data: rows, error } = await q;
  if (error) throw error;
  const list = (rows ?? []) as PlanBudgetLineRow[];
  if (list.length === 0) return [];

  const scenarioIds = [...new Set(list.map((r) => r.scenario_id))];
  const leIds = [...new Set(list.map((r) => r.legal_entity_id))];
  const pjIds = [...new Set(list.map((r) => r.project_id).filter((x): x is string => x != null))];
  const ccIds = [...new Set(list.map((r) => r.cost_center_id).filter((x): x is string => x != null))];

  const [scRes, leRes, pjRes, ccRes] = await Promise.all([
    scenarioIds.length > 0
      ? supabase
          .from("finance_plan_budget_scenarios")
          .select("id, name")
          .eq("tenant_id", tenantId)
          .in("id", scenarioIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    leIds.length > 0
      ? supabase.from("hr_core_legal_entities").select("id, name").eq("tenant_id", tenantId).in("id", leIds)
      : Promise.resolve({ data: [] as { id: string; name: string | null }[] }),
    pjIds.length > 0
      ? supabase.from("projects").select("id, code, name").eq("tenant_id", tenantId).in("id", pjIds)
      : Promise.resolve({ data: [] as { id: string; code: string | null; name: string | null }[] }),
    ccIds.length > 0
      ? supabase.from("cost_centers").select("id, code, name").eq("tenant_id", tenantId).in("id", ccIds)
      : Promise.resolve({ data: [] as { id: string; code: string | null; name: string | null }[] }),
  ]);

  const scMap = new Map((scRes.data ?? []).map((r) => [r.id, r.name]));
  const leMap = new Map((leRes.data ?? []).map((r) => [r.id, r.name ?? null]));
  const pjMap = new Map(
    (pjRes.data ?? []).map((r) => [r.id, buildLabel(r.code, r.name)])
  );
  const ccMap = new Map(
    (ccRes.data ?? []).map((r) => [r.id, buildLabel(r.code, r.name)])
  );

  return list.map((r) => ({
    ...r,
    legal_entity_name: leMap.get(r.legal_entity_id) ?? null,
    project_label: r.project_id ? pjMap.get(r.project_id) ?? null : null,
    cost_center_label: r.cost_center_id ? ccMap.get(r.cost_center_id) ?? null : null,
    scenario_name: scMap.get(r.scenario_id) ?? null,
  }));
}

/** Distinct `YYYY-MM` aus Planzeilen eines Szenarios (für MonthPicker-Filter). */
export async function listDistinctPlanBudgetYearMonths(
  supabase: SupabaseClient,
  tenantId: string,
  scenarioId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("finance_plan_budget_lines")
    .select("period_start")
    .eq("tenant_id", tenantId)
    .eq("scenario_id", scenarioId);
  if (error) throw error;

  const set = new Set<string>();
  for (const row of data ?? []) {
    const ym = periodStartToYearMonth(String(row.period_start));
    if (ym) set.add(ym);
  }
  return [...set].sort();
}

/** Gruppiert nach Kalendermonat und Rechtsträger (konservative Erstaggregation für Steuerung/FBAS). */
export function aggregatePlanBudgetLinesByPeriodAndLegalEntity(
  rows: Pick<PlanBudgetLineRow, "period_start" | "legal_entity_id" | "plan_amount_minor" | "currency_code">[]
): { key: string; period_start: string; legal_entity_id: string; currency_code: string; sum_minor: bigint }[] {
  const map = new Map<string, bigint>();
  for (const r of rows) {
    const key = `${r.period_start}|${r.legal_entity_id}|${r.currency_code}`;
    const v = BigInt(Math.trunc(r.plan_amount_minor));
    map.set(key, (map.get(key) ?? BigInt(0)) + v);
  }
  return [...map.entries()].map(([key, sum_minor]) => {
    const [period_start, legal_entity_id, currency_code] = key.split("|");
    return { key, period_start, legal_entity_id, currency_code, sum_minor };
  });
}
