/**
 * Granulare Loader für BvA-Detailtabellen: Projekt × (Lieferant|Mitarbeitende) × Währung.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";
import {
  FBAS1_INVOICE_REVENUE_STATUSES,
  FBCP1_CASH_PAYMENT_INCLUDED_STATUS,
  FBEP1_EMPLOYEE_PAYMENT_RUN_INCLUDED_STATUSES,
  FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES,
  financePaymentAmountToMinorUnits,
  type BudgetVsActualActualMode,
  type BudgetVsActualFilters,
} from "./budget-vs-actual-service";
import {
  loadInvoicesInLegalEntityScope,
  loadLocationIdsForLegalEntity,
} from "./finance-invoice-legal-entity-scope";
import { resolveBudgetVsActualPeriodBounds } from "./finance-month-range";

export const BVA_NULL_PROJECT_KEY = "__null__";
export const BVA_NULL_VENDOR_KEY = "__null__";
export const BVA_NULL_EMPLOYEE_KEY = "__null__";

export type ProjectCurrencyMinor = Map<string, bigint>;
/** project → currency → remark text (Plan/Budget notes, merged) */
export type ProjectCurrencyNotes = Map<string, string>;
/** project → currency → notes */
export type ProjectCurrencyNotesByProject = Map<string, ProjectCurrencyNotes>;
/** project → vendor → currency → minor */
export type ProjectVendorCurrencyMinor = Map<string, Map<string, Map<string, bigint>>>;
/** project → employee → currency → minor */
export type ProjectEmployeeCurrencyMinor = Map<string, Map<string, Map<string, bigint>>>;

export function projectKeyFromId(projectId: string | null | undefined): string {
  return projectId?.trim() ? projectId.trim() : BVA_NULL_PROJECT_KEY;
}

function chunkIds<T>(ids: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

function addDimensionMinor(
  outer: Map<string, Map<string, Map<string, bigint>>>,
  projectKey: string,
  dimensionKey: string,
  currency: string,
  minor: bigint,
) {
  let byDimension = outer.get(projectKey);
  if (!byDimension) {
    byDimension = new Map();
    outer.set(projectKey, byDimension);
  }
  let byCur = byDimension.get(dimensionKey);
  if (!byCur) {
    byCur = new Map();
    byDimension.set(dimensionKey, byCur);
  }
  const cur = currency.trim().toUpperCase();
  byCur.set(cur, (byCur.get(cur) ?? BigInt(0)) + minor);
}

function addProjectCurrency(
  map: Map<string, ProjectCurrencyMinor>,
  projectKey: string,
  currency: string,
  minor: bigint,
) {
  let inner = map.get(projectKey);
  if (!inner) {
    inner = new Map();
    map.set(projectKey, inner);
  }
  const cur = currency.trim().toUpperCase();
  inner.set(cur, (inner.get(cur) ?? BigInt(0)) + minor);
}

function appendProjectCurrencyNote(
  map: ProjectCurrencyNotesByProject,
  projectKey: string,
  currency: string,
  note: string | null | undefined,
) {
  const trimmed = note?.trim();
  if (!trimmed) return;
  let inner = map.get(projectKey);
  if (!inner) {
    inner = new Map();
    map.set(projectKey, inner);
  }
  const cur = currency.trim().toUpperCase();
  const prev = inner.get(cur);
  inner.set(cur, prev ? `${prev} · ${trimmed}` : trimmed);
}

export type PlanRevenueExpenseAggregate = {
  revenueByProject: Map<string, ProjectCurrencyMinor>;
  expenseByProject: Map<string, ProjectCurrencyMinor>;
  revenueNotesByProject: ProjectCurrencyNotesByProject;
  expenseNotesByProject: ProjectCurrencyNotesByProject;
};

export function mergePlanRevenueExpenseToNet(
  revenueByProject: Map<string, ProjectCurrencyMinor>,
  expenseByProject: Map<string, ProjectCurrencyMinor>,
): Map<string, ProjectCurrencyMinor> {
  const out = new Map<string, ProjectCurrencyMinor>();
  const keys = new Set<string>([...revenueByProject.keys(), ...expenseByProject.keys()]);
  for (const pk of keys) {
    const rev = revenueByProject.get(pk);
    const exp = expenseByProject.get(pk);
    const cur = new Set<string>([...(rev?.keys() ?? []), ...(exp?.keys() ?? [])]);
    const inner = new Map<string, bigint>();
    for (const c of cur) {
      const sum = (rev?.get(c) ?? BigInt(0)) - (exp?.get(c) ?? BigInt(0));
      if (sum !== BigInt(0)) inner.set(c, sum);
    }
    if (inner.size > 0) out.set(pk, inner);
  }
  return out;
}

export async function loadPlanMinorByProjectAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  periodEndExclusive: string,
): Promise<Map<string, ProjectCurrencyMinor>> {
  const agg = await loadPlanRevenueExpenseByProjectAndCurrency(
    supabase,
    filters,
    periodStart,
    periodEndExclusive,
  );
  return mergePlanRevenueExpenseToNet(agg.revenueByProject, agg.expenseByProject);
}

/** FPBF1: positive Zeilen = Planumsatz, negative Zeilen = Planausgabe (Betrag absolut). */
export async function loadPlanRevenueExpenseByProjectAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  periodEndExclusive: string,
): Promise<PlanRevenueExpenseAggregate> {
  let q = supabase
    .from("finance_plan_budget_lines")
    .select("project_id, plan_amount_minor, currency_code, notes")
    .eq("tenant_id", filters.tenantId)
    .eq("scenario_id", filters.scenarioId)
    .gte("period_start", periodStart)
    .lt("period_start", periodEndExclusive)
    .eq("legal_entity_id", filters.legalEntityId);
  if (filters.projectId) {
    q = q.eq("project_id", filters.projectId);
  }
  const { data, error } = await q;
  if (error) throw error;

  const revenueByProject = new Map<string, ProjectCurrencyMinor>();
  const expenseByProject = new Map<string, ProjectCurrencyMinor>();
  const revenueNotesByProject: ProjectCurrencyNotesByProject = new Map();
  const expenseNotesByProject: ProjectCurrencyNotesByProject = new Map();
  for (const row of data ?? []) {
    const pk = projectKeyFromId(row.project_id as string | null);
    const minor = BigInt(Math.trunc(Number(row.plan_amount_minor)));
    const cur = normalizeFinanceCurrencyCode(row.currency_code as string);
    const notes = row.notes as string | null;
    if (minor >= BigInt(0)) {
      addProjectCurrency(revenueByProject, pk, cur, minor);
      appendProjectCurrencyNote(revenueNotesByProject, pk, cur, notes);
    } else if (minor < BigInt(0)) {
      addProjectCurrency(expenseByProject, pk, cur, -minor);
      appendProjectCurrencyNote(expenseNotesByProject, pk, cur, notes);
    }
  }
  return { revenueByProject, expenseByProject, revenueNotesByProject, expenseNotesByProject };
}

export async function loadInvoiceIssuedMinorByProjectAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
  locationIds: string[],
): Promise<Map<string, ProjectCurrencyMinor>> {
  const out = new Map<string, ProjectCurrencyMinor>();
  const rows = await loadInvoicesInLegalEntityScope(supabase, filters, locationIds, {
    statuses: FBAS1_INVOICE_REVENUE_STATUSES,
    issueDateGte: periodStart,
    issueDateLt: endExclusive,
    issueDateRequired: true,
  });
  for (const row of rows) {
    const pk = projectKeyFromId(row.project_id);
    addProjectCurrency(out, pk, row.currency_code, BigInt(row.total_cents));
  }
  return out;
}

/** Ausgangsrechnungen im Entwurf (Pipeline) im Kalendermonat. */
export async function loadInvoicePipelineMinorByProjectAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
  locationIds: string[],
): Promise<Map<string, ProjectCurrencyMinor>> {
  const out = new Map<string, ProjectCurrencyMinor>();
  const paidStart = `${periodStart}T00:00:00.000Z`;
  const paidEnd = `${endExclusive}T00:00:00.000Z`;

  const rows = await loadInvoicesInLegalEntityScope(supabase, filters, locationIds, {
    statuses: ["draft"],
  });

  for (const row of rows) {
    const issueDate = row.issue_date;
    const createdAt = row.created_at;
    const inMonth =
      (issueDate && issueDate >= periodStart && issueDate < endExclusive) ||
      (!issueDate &&
        createdAt &&
        createdAt >= paidStart &&
        createdAt < paidEnd);
    if (!inMonth) continue;

    const pk = projectKeyFromId(row.project_id);
    addProjectCurrency(out, pk, row.currency_code, BigInt(row.total_cents));
  }
  return out;
}

export async function loadCashPaymentMinorByProjectAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
  locationIds: string[],
): Promise<Map<string, ProjectCurrencyMinor>> {
  const out = new Map<string, ProjectCurrencyMinor>();

  const scopeInvoices = await loadInvoicesInLegalEntityScope(
    supabase,
    filters,
    locationIds,
  );
  const invoiceProject = new Map(
    scopeInvoices.map((inv) => [inv.id, projectKeyFromId(inv.project_id)]),
  );
  const invoiceIds = [...invoiceProject.keys()];
  if (invoiceIds.length === 0) return out;

  const paidStart = `${periodStart}T00:00:00.000Z`;
  const paidEnd = `${endExclusive}T00:00:00.000Z`;

  for (const part of chunkIds(invoiceIds, 400)) {
    const { data: payRows, error: payErr } = await supabase
      .from("finance_payments")
      .select("amount, currency_code, invoice_id")
      .eq("tenant_id", filters.tenantId)
      .eq("status", FBCP1_CASH_PAYMENT_INCLUDED_STATUS)
      .not("paid_at", "is", null)
      .gte("paid_at", paidStart)
      .lt("paid_at", paidEnd)
      .in("invoice_id", part);
    if (payErr) throw payErr;

    for (const row of payRows ?? []) {
      const invoiceId = row.invoice_id as string;
      const pk = invoiceProject.get(invoiceId) ?? BVA_NULL_PROJECT_KEY;
      const minor = BigInt(financePaymentAmountToMinorUnits(row.amount));
      addProjectCurrency(
        out,
        pk,
        normalizeFinanceCurrencyCode(row.currency_code as string | null),
        minor,
      );
    }
  }
  return out;
}

export async function loadVendorApMinorByProjectVendorAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
): Promise<ProjectVendorCurrencyMinor> {
  const out: ProjectVendorCurrencyMinor = new Map();

  let q = supabase
    .from("finance_accounts_payable")
    .select("project_id, vendor_id, total_minor, currency_code")
    .eq("tenant_id", filters.tenantId)
    .eq("legal_entity_id", filters.legalEntityId)
    .not("issue_date", "is", null)
    .gte("issue_date", periodStart)
    .lt("issue_date", endExclusive)
    .in("status", [...FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES]);
  if (filters.projectId) {
    q = q.eq("project_id", filters.projectId);
  }
  const vid = filters.vendorId?.trim();
  if (vid) {
    q = q.eq("vendor_id", vid);
  }
  const { data, error } = await q;
  if (error) throw error;

  for (const row of data ?? []) {
    const pk = projectKeyFromId(row.project_id as string | null);
    const vk = row.vendor_id ? (row.vendor_id as string) : BVA_NULL_VENDOR_KEY;
    const minor = BigInt(Math.trunc(Number(row.total_minor ?? 0)));
    addDimensionMinor(
      out,
      pk,
      vk,
      normalizeFinanceCurrencyCode(row.currency_code as string | null),
      minor,
    );
  }
  return out;
}

export async function loadFeprMinorByProjectEmployeeAndCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
): Promise<ProjectEmployeeCurrencyMinor> {
  const out: ProjectEmployeeCurrencyMinor = new Map();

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
  if (runIds.length === 0) return out;

  const eid = filters.employeeId?.trim();
  const prj = filters.projectId?.trim();

  for (const part of chunkIds(runIds, 400)) {
    let itemQ = supabase
      .from("employee_payment_run_items")
      .select("project_id, employee_id, amount_minor, currency_code")
      .eq("tenant_id", filters.tenantId)
      .eq("line_status", "included")
      .in("run_id", part);
    if (prj) itemQ = itemQ.eq("project_id", prj);
    if (eid) itemQ = itemQ.eq("employee_id", eid);
    const { data: itemRows, error: itemErr } = await itemQ;
    if (itemErr) throw itemErr;

    for (const row of itemRows ?? []) {
      const pk = projectKeyFromId(row.project_id as string | null);
      const ek = row.employee_id ? (row.employee_id as string) : BVA_NULL_EMPLOYEE_KEY;
      const minor = BigInt(Math.trunc(Number(row.amount_minor ?? 0)));
      addDimensionMinor(
        out,
        pk,
        ek,
        normalizeFinanceCurrencyCode(row.currency_code as string | null),
        minor,
      );
    }
  }
  return out;
}

export type BvaDimensionalContext = {
  periodStart: string;
  endExclusive: string;
  actualMode: BudgetVsActualActualMode;
  locationIds: string[];
  planRevenueByProject: Map<string, ProjectCurrencyMinor>;
  planExpenseByProject: Map<string, ProjectCurrencyMinor>;
  planRevenueNotesByProject: ProjectCurrencyNotesByProject;
  planExpenseNotesByProject: ProjectCurrencyNotesByProject;
  actualByProject: Map<string, ProjectCurrencyMinor>;
  pipelineByProject: Map<string, ProjectCurrencyMinor>;
  cashByProject: Map<string, ProjectCurrencyMinor>;
  vendorApByProject: ProjectVendorCurrencyMinor;
  feprByProject: ProjectEmployeeCurrencyMinor;
};

export async function loadBvaDimensionalContext(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
): Promise<BvaDimensionalContext | null> {
  const bounds = resolveBudgetVsActualPeriodBounds(filters.yearMonth, filters.yearMonthEnd);
  if (!bounds) return null;
  const { periodStart, periodEndExclusive: endExclusive } = bounds;

  const actualMode: BudgetVsActualActualMode = filters.actualMode ?? "invoice_issued";
  const usesLocationBridge =
    actualMode === "invoice_issued" || actualMode === "cash_payment";
  const locationIds = usesLocationBridge
    ? await loadLocationIdsForLegalEntity(supabase, filters.tenantId, filters.legalEntityId)
    : [];

  const {
    revenueByProject: planRevenueByProject,
    expenseByProject: planExpenseByProject,
    revenueNotesByProject: planRevenueNotesByProject,
    expenseNotesByProject: planExpenseNotesByProject,
  } = await loadPlanRevenueExpenseByProjectAndCurrency(supabase, filters, periodStart, endExclusive);

  let actualByProject = new Map<string, ProjectCurrencyMinor>();
  let pipelineByProject = new Map<string, ProjectCurrencyMinor>();
  let cashByProject = new Map<string, ProjectCurrencyMinor>();
  let vendorApByProject: ProjectVendorCurrencyMinor = new Map();
  let feprByProject: ProjectEmployeeCurrencyMinor = new Map();

  if (actualMode === "cash_payment") {
    actualByProject = await loadCashPaymentMinorByProjectAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
      locationIds,
    );
  } else if (actualMode === "vendor_ap_cost") {
    vendorApByProject = await loadVendorApMinorByProjectVendorAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
    );
  } else if (actualMode === "employee_payment_run") {
    feprByProject = await loadFeprMinorByProjectEmployeeAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
    );
  } else {
    [actualByProject, pipelineByProject, cashByProject, vendorApByProject] = await Promise.all([
      loadInvoiceIssuedMinorByProjectAndCurrency(
        supabase,
        filters,
        periodStart,
        endExclusive,
        locationIds,
      ),
      loadInvoicePipelineMinorByProjectAndCurrency(
        supabase,
        filters,
        periodStart,
        endExclusive,
        locationIds,
      ),
      loadCashPaymentMinorByProjectAndCurrency(
        supabase,
        filters,
        periodStart,
        endExclusive,
        locationIds,
      ),
      loadVendorApMinorByProjectVendorAndCurrency(
        supabase,
        filters,
        periodStart,
        endExclusive,
      ),
    ]);
  }

  return {
    periodStart,
    endExclusive,
    actualMode,
    locationIds,
    planRevenueByProject,
    planExpenseByProject,
    planRevenueNotesByProject,
    planExpenseNotesByProject,
    actualByProject,
    pipelineByProject,
    cashByProject,
    vendorApByProject,
    feprByProject,
  };
}

export type ActualFamiliesDimensionalContext = {
  periodStart: string;
  endExclusive: string;
  locationIds: string[];
  planByProject: Map<string, ProjectCurrencyMinor>;
  planRevenueNotesByProject: ProjectCurrencyNotesByProject;
  planExpenseNotesByProject: ProjectCurrencyNotesByProject;
  invoiceByProject: Map<string, ProjectCurrencyMinor>;
  pipelineByProject: Map<string, ProjectCurrencyMinor>;
  cashByProject: Map<string, ProjectCurrencyMinor>;
  vendorApByProject: ProjectVendorCurrencyMinor;
  feprByProject: ProjectEmployeeCurrencyMinor;
};

/** Alle Ist-Familien je Projekt — für Ist-Familien-Vergleich (nebeneinander). */
export async function loadActualFamiliesDimensionalContext(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
): Promise<ActualFamiliesDimensionalContext | null> {
  const bounds = resolveBudgetVsActualPeriodBounds(filters.yearMonth, filters.yearMonthEnd);
  if (!bounds) return null;
  const { periodStart, periodEndExclusive: endExclusive } = bounds;

  const locationIds = await loadLocationIdsForLegalEntity(
    supabase,
    filters.tenantId,
    filters.legalEntityId,
  );

  const [
    planAgg,
    invoiceByProject,
    pipelineByProject,
    cashByProject,
    vendorApByProject,
    feprByProject,
  ] = await Promise.all([
    loadPlanRevenueExpenseByProjectAndCurrency(supabase, filters, periodStart, endExclusive),
    loadInvoiceIssuedMinorByProjectAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
      locationIds,
    ),
    loadInvoicePipelineMinorByProjectAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
      locationIds,
    ),
    loadCashPaymentMinorByProjectAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
      locationIds,
    ),
    loadVendorApMinorByProjectVendorAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
    ),
    loadFeprMinorByProjectEmployeeAndCurrency(
      supabase,
      filters,
      periodStart,
      endExclusive,
    ),
  ]);

  const planByProject = mergePlanRevenueExpenseToNet(
    planAgg.revenueByProject,
    planAgg.expenseByProject,
  );

  return {
    periodStart,
    endExclusive,
    locationIds,
    planByProject,
    planRevenueNotesByProject: planAgg.revenueNotesByProject,
    planExpenseNotesByProject: planAgg.expenseNotesByProject,
    invoiceByProject,
    pipelineByProject,
    cashByProject,
    vendorApByProject,
    feprByProject,
  };
}
