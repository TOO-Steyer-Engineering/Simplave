import type { SupabaseClient } from "@supabase/supabase-js";
import {
  FBAS1_INVOICE_REVENUE_STATUSES,
  FBEP1_EMPLOYEE_PAYMENT_RUN_INCLUDED_STATUSES,
  FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES,
  type BudgetVsActualFilters,
} from "@/lib/finance/budget-vs-actual-service";
import {
  loadInvoicesInLegalEntityScope,
  loadLocationIdsForLegalEntity,
} from "@/lib/finance/finance-invoice-legal-entity-scope";
import { resolveBudgetVsActualPeriodBounds } from "@/lib/finance/finance-month-range";

function chunkIds<T>(ids: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

export type ActualFamiliesScopeFilterIds = {
  projectIds: string[];
  vendorIds: string[];
  employeeIds: string[];
};


/** Nur Projekte/Lieferanten/Mitarbeitende mit Daten im aktuellen Vergleichsumfang (Monat, LE, Planversion). */
export async function loadActualFamiliesScopeFilterIds(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
): Promise<ActualFamiliesScopeFilterIds> {
  const bounds = resolveBudgetVsActualPeriodBounds(filters.yearMonth, filters.yearMonthEnd);
  if (!bounds || !filters.legalEntityId || !filters.scenarioId) {
    return { projectIds: [], vendorIds: [], employeeIds: [] };
  }
  const { periodStart, periodEndExclusive: endExclusive } = bounds;

  const projectIdSet = new Set<string>();
  const vendorIdSet = new Set<string>();
  const employeeIdSet = new Set<string>();

  let planQ = supabase
    .from("finance_plan_budget_lines")
    .select("project_id")
    .eq("tenant_id", filters.tenantId)
    .eq("scenario_id", filters.scenarioId)
    .gte("period_start", periodStart)
    .lt("period_start", endExclusive)
    .eq("legal_entity_id", filters.legalEntityId)
    .not("project_id", "is", null);
  const { data: planRows, error: planErr } = await planQ;
  if (planErr) throw planErr;
  for (const row of planRows ?? []) {
    if (row.project_id) projectIdSet.add(row.project_id as string);
  }

  let apQ = supabase
    .from("finance_accounts_payable")
    .select("vendor_id")
    .eq("tenant_id", filters.tenantId)
    .eq("legal_entity_id", filters.legalEntityId)
    .not("issue_date", "is", null)
    .gte("issue_date", periodStart)
    .lt("issue_date", endExclusive)
    .in("status", [...FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES])
    .not("vendor_id", "is", null);
  if (filters.projectId?.trim()) {
    apQ = apQ.eq("project_id", filters.projectId.trim());
  }
  const { data: apRows, error: apErr } = await apQ;
  if (apErr) throw apErr;
  for (const row of apRows ?? []) {
    if (row.vendor_id) vendorIdSet.add(row.vendor_id as string);
  }

  const locationIds = await loadLocationIdsForLegalEntity(
    supabase,
    filters.tenantId,
    filters.legalEntityId,
  );

  const issuedInvoices = await loadInvoicesInLegalEntityScope(
    supabase,
    filters,
    locationIds,
    {
      statuses: [...FBAS1_INVOICE_REVENUE_STATUSES],
      issueDateGte: periodStart,
      issueDateLt: endExclusive,
      issueDateRequired: true,
    },
  );
  for (const row of issuedInvoices) {
    if (row.project_id) projectIdSet.add(row.project_id);
  }

  const draftInvoices = await loadInvoicesInLegalEntityScope(
    supabase,
    filters,
    locationIds,
    { statuses: ["draft"] },
  );
  const paidStart = `${periodStart}T00:00:00.000Z`;
  const paidEnd = `${endExclusive}T00:00:00.000Z`;
  for (const row of draftInvoices) {
    const inMonth =
      (row.issue_date && row.issue_date >= periodStart && row.issue_date < endExclusive) ||
      (!row.issue_date &&
        row.created_at &&
        row.created_at >= paidStart &&
        row.created_at < paidEnd);
    if (inMonth && row.project_id) projectIdSet.add(row.project_id);
  }

  let apProjectQ = supabase
    .from("finance_accounts_payable")
    .select("project_id")
    .eq("tenant_id", filters.tenantId)
    .eq("legal_entity_id", filters.legalEntityId)
    .not("issue_date", "is", null)
    .gte("issue_date", periodStart)
    .lt("issue_date", endExclusive)
    .in("status", [...FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES])
    .not("project_id", "is", null);
  const { data: apProjectRows, error: apProjectErr } = await apProjectQ;
  if (apProjectErr) throw apProjectErr;
  for (const row of apProjectRows ?? []) {
    if (row.project_id) projectIdSet.add(row.project_id as string);
  }

  const { data: runRows, error: runErr } = await supabase
    .from("employee_payment_runs")
    .select("id")
    .eq("tenant_id", filters.tenantId)
    .eq("legal_entity_id", filters.legalEntityId)
    .in("status", [...FBEP1_EMPLOYEE_PAYMENT_RUN_INCLUDED_STATUSES])
    .lt("covered_period_start", endExclusive)
    .gte("covered_period_end", periodStart);
  if (runErr) throw runErr;

  const runIds = (runRows ?? [])
    .map((r) => r.id as string)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  if (runIds.length > 0) {
    for (const part of chunkIds(runIds, 400)) {
      let itemQ = supabase
        .from("employee_payment_run_items")
        .select("employee_id, project_id")
        .eq("tenant_id", filters.tenantId)
        .eq("line_status", "included")
        .in("run_id", part);
      if (filters.projectId?.trim()) {
        itemQ = itemQ.eq("project_id", filters.projectId.trim());
      }
      const { data: itemRows, error: itemErr } = await itemQ;
      if (itemErr) throw itemErr;
      for (const row of itemRows ?? []) {
        if (row.employee_id) employeeIdSet.add(row.employee_id as string);
        if (row.project_id) projectIdSet.add(row.project_id as string);
      }
    }
  }

  return {
    projectIds: [...projectIdSet].sort(),
    vendorIds: [...vendorIdSet].sort(),
    employeeIds: [...employeeIdSet].sort(),
  };
}

export function filterOptionsByIds<T extends { id: string }>(
  all: T[],
  ids: string[],
  selectedId?: string,
): T[] {
  const idSet = new Set(ids);
  const out = all.filter((row) => idSet.has(row.id));
  if (selectedId && !idSet.has(selectedId)) {
    const selected = all.find((row) => row.id === selectedId);
    if (selected) out.push(selected);
  }
  return out;
}
