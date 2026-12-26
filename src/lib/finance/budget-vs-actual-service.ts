/**
 * FBAS1 — Budget vs. Actual: Vergleich FPBF1-Planzeilen mit kanonischen Istwerten.
 *
 * Ist (dieser Block): Umsatz aus Ausgangsrechnungen (`public.finance_invoices`) nach Ausstellungsmonat,
 * Status sent/paid/overdue, zuordenbar über `location_id` → `locations.legal_entity_id`.
 * Keine AP-/Kosten-Istwerte, keine Payroll-Daten.
 *
 * FBCP1 — separater Modus „Cash payment actual“: nur `public.finance_payments` mit `status = succeeded`,
 * `paid_at` im Kalendermonat (UTC), Zuordnung Rechtsträger/Projekt über verknüpfte Rechnung.
 *
 * FBVC1 — separater Modus „Vendor AP cost actual“: nur `public.finance_accounts_payable` mit
 * eingeschlossenen Status, `issue_date` im Kalendermonat, Rechtsträger direkt über `legal_entity_id`.
 * Keine Vermischung mit Rechnungsumsatz-, Cash- oder FEPR-Ist.
 *
 * FBEP1 — separater Modus „Employee payment run actual“: nur FEPR2-Tabellen `employee_payment_runs` /
 * `employee_payment_run_items`; Run-Status posted_exported/completed; Positionszeilen `included`;
 * Kalendermonat über Überlappung von `covered_period_*` mit dem gewählten Monat; Rechtsträger am Run.
 *
 * @see docs/finance/FBAS1_FINANCE_BUDGET_VS_ACTUAL_FOUNDATION.md
 * @see docs/finance/FBAX2_FINANCE_BUDGET_VS_ACTUAL_AND_PLAN_ACTUAL_SOURCE_EXPANSION_ALIGNMENT.md (Ist-Quellen-Familien; keine Vermischung ohne eigenes Modus-Design)
 * @see docs/finance/FBCP1_FINANCE_BUDGET_VS_ACTUAL_CASH_PAYMENT_ACTUAL_MODE.md
 * @see docs/finance/FBVC1_FINANCE_BUDGET_VS_ACTUAL_VENDOR_AP_COST_ACTUAL_MODE.md
 * @see docs/finance/FBEP1_FINANCE_BUDGET_VS_ACTUAL_EMPLOYEE_PAYMENT_RUN_ACTUAL_ALIGNMENT_AND_MODE.md
 * @see docs/finance/FCMB1_FINANCE_COMPARISON_AND_MANAGEMENT_BLOCK_FOR_SEPARATED_ACTUAL_FAMILIES.md (Nebeneinander-Vergleich ohne gemischtes Ist)
 * @see docs/finance/FBDP1_FINANCE_BVA_ACTUAL_FAMILIES_DIMENSION_AND_PROJECT_DEEPENING.md (Vendor-/Employee-Dimensionen)
 * @see docs/finance/FPCF1_FINANCE_PROJECT_ALLOCATION_FOUNDATION_FOR_NON_PROJECT_SCOPED_ACTUAL_FAMILIES.md (optionales project_id auf AP/FEPR-Quellen)
 * @see docs/finance/FPAU1_FINANCE_PROJECT_ALLOCATION_USAGE_ENABLEMENT_FOR_AP_AND_FEPR.md (operative Erfassung)
 * @see docs/finance/FPAV1_FINANCE_PROJECT_ALLOCATED_ACTUAL_FAMILY_ACTIVATION_IN_BVA_AND_COMPARISON.md (BvA/Vergleich: Projekt-Ist AP/FEPR aktiv)
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";
import {
  loadInvoicesInLegalEntityScope,
  loadLocationIdsForLegalEntity,
} from "./finance-invoice-legal-entity-scope";
import { resolveBudgetVsActualPeriodBounds } from "./finance-month-range";
import { normalizePeriodStartFromYearMonth } from "./plan-budget-lines-validation";

export const FBAS1_INVOICE_REVENUE_STATUSES = ["sent", "paid", "overdue"] as const;

/** FPWP1 / Schema: nur `succeeded` ist kanonisch gebuchter Zahlungseingang; keine Vermischung mit anderen Status. */
export const FBCP1_CASH_PAYMENT_INCLUDED_STATUS = "succeeded" as const;

/**
 * FBVC1: gebuchte Lieferanten-Verbindlichkeit als Kosten-Ist; keine Entwürfe/Stornos.
 * `draft`/`void` sind ausgeschlossen; kein Bezug zu Vendor Payment Runs oder FEPR.
 */
export const FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES = ["open", "partially_paid", "paid"] as const;

/**
 * FBEP1 / FEPR2: nur nach Export/Posting gebuchte Läufe; kein Entwurf, keine Vorbereitung, kein voided.
 * @see docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md
 */
export const FBEP1_EMPLOYEE_PAYMENT_RUN_INCLUDED_STATUSES = ["posted_exported", "completed"] as const;

export type BudgetVsActualActualMode =
  | "invoice_issued"
  | "cash_payment"
  | "vendor_ap_cost"
  | "employee_payment_run";

export type BudgetVsActualFilters = {
  tenantId: string;
  /** Kalendermonat YYYY-MM (Von, inklusive) */
  yearMonth: string;
  /** Optional Bis-Kalendermonat YYYY-MM (inklusive); Default = yearMonth */
  yearMonthEnd?: string | null;
  legalEntityId: string;
  projectId?: string | null;
  /** FBSL1: Plan nur aus diesem Szenario; Ist unverändert. */
  scenarioId: string;
  /** Standard: Rechnungsumsatz-Ist; `cash_payment` = nur finance_payments (FBCP1). */
  actualMode?: BudgetVsActualActualMode;
  /**
   * FBDP1 / FBVC1: optional `finance_accounts_payable.vendor_id` (mit oder ohne Projektfilter).
   */
  vendorId?: string | null;
  /**
   * FBDP1 / FBEP1: optional `employee_payment_run_items.employee_id` (mit oder ohne Projektfilter).
   */
  employeeId?: string | null;
};

export type BudgetVsActualComparisonResult = {
  period_start: string;
  period_end_exclusive: string;
  rows: BudgetVsActualCurrencyRow[];
  locationCount: number;
  /** Nur bei Rechnungs- und Cash-Ist: Standort-Brücke; bei FBVC1 false (kein „keine Standorte“-Hinweis). */
  actualUsesLocationBridge: boolean;
  actualMode: BudgetVsActualActualMode;
};

export type BudgetVsActualCurrencyRow = {
  currency_code: string;
  plan_minor: bigint;
  actual_minor: bigint;
  variance_minor: bigint;
  /** Nur wenn plan_minor ≠ 0 */
  variance_pct: number | null;
};

/**
 * FCMB1: eine Zeile je Währung — Plan (FPBF1) und vier getrennte Ist-Familien nebeneinander.
 * Keine Summen-Spalte über Familien; Spalten sind nicht als ein kanonisches „Gesamt-Ist“ lesbar.
 */
export type SeparatedActualFamiliesComparisonRow = {
  currency_code: string;
  plan_minor: bigint;
  invoice_issued_actual_minor: bigint;
  cash_payment_actual_minor: bigint;
  vendor_ap_cost_actual_minor: bigint;
  employee_payment_run_actual_minor: bigint;
};

export type SeparatedActualFamiliesComparisonResult = {
  period_start: string;
  period_end_exclusive: string;
  rows: SeparatedActualFamiliesComparisonRow[];
  /** Standorte für Rechnungs-/Cash-Ist (LE über locations); 0 = kein Ist über Standort-Brücke. */
  locationCount: number;
  /** FBDP1: optionaler Vendor-Filter auf AP-Ist aktiv (kanonisches vendor_id). */
  vendorDimensionApplied: boolean;
  /** FBDP1: optionaler Employee-Filter auf FEPR-Ist aktiv (kanonisches employee_id auf Positionszeilen). */
  employeeDimensionApplied: boolean;
};

/** Erster Tag des Folgemonats (exklusives Ende für issue_date < endExclusive). */
export function periodEndExclusive(periodStartYmd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(periodStartYmd.trim());
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = new Date(Date.UTC(y, mo - 1, 1));
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

function sumByCurrency(rows: { currency_code: string; cents: number }[]): Map<string, bigint> {
  const m = new Map<string, bigint>();
  for (const r of rows) {
    const cur = r.currency_code.trim().toUpperCase();
    const v = BigInt(Math.trunc(r.cents));
    m.set(cur, (m.get(cur) ?? BigInt(0)) + v);
  }
  return m;
}

/** `finance_payments.amount` ist in Haupteinheiten (numeric); Plan/Ist-Vergleich nutzt Minoreinheiten wie FPBF1. */
export function financePaymentAmountToMinorUnits(amount: unknown): number {
  const n = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function chunkIds<T>(ids: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

async function loadPlanMinorByCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  periodEndExclusive: string,
): Promise<Map<string, bigint>> {
  let q = supabase
    .from("finance_plan_budget_lines")
    .select("plan_amount_minor, currency_code")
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
  const rows = (data ?? []).map((r) => ({
    currency_code: r.currency_code as string,
    cents: Number(r.plan_amount_minor),
  }));
  return sumByCurrency(rows);
}

async function loadInvoiceRevenueMinorByCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
  locationIds: string[],
): Promise<Map<string, bigint>> {
  const rows = await loadInvoicesInLegalEntityScope(supabase, filters, locationIds, {
    statuses: [...FBAS1_INVOICE_REVENUE_STATUSES],
    issueDateGte: periodStart,
    issueDateLt: endExclusive,
    issueDateRequired: true,
  });
  const centsRows = rows.map((r) => ({
    currency_code: r.currency_code,
    cents: r.total_cents,
  }));
  return sumByCurrency(centsRows);
}

async function loadCashPaymentActualMinorByCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string,
  locationIds: string[],
): Promise<Map<string, bigint>> {
  const scopeInvoices = await loadInvoicesInLegalEntityScope(
    supabase,
    filters,
    locationIds,
  );
  const invoiceIds = scopeInvoices.map((inv) => inv.id);
  if (invoiceIds.length === 0) {
    return new Map();
  }

  const paidStart = `${periodStart}T00:00:00.000Z`;
  const paidEnd = `${endExclusive}T00:00:00.000Z`;

  const centsRows: { currency_code: string; cents: number }[] = [];
  for (const part of chunkIds(invoiceIds, 400)) {
    const { data: payRows, error: payErr } = await supabase
      .from("finance_payments")
      .select("amount, currency_code")
      .eq("tenant_id", filters.tenantId)
      .eq("status", FBCP1_CASH_PAYMENT_INCLUDED_STATUS)
      .not("paid_at", "is", null)
      .gte("paid_at", paidStart)
      .lt("paid_at", paidEnd)
      .in("invoice_id", part);
    if (payErr) throw payErr;
    for (const r of payRows ?? []) {
      centsRows.push({
        currency_code: normalizeFinanceCurrencyCode(r.currency_code as string | null),
        cents: financePaymentAmountToMinorUnits(r.amount),
      });
    }
  }
  return sumByCurrency(centsRows);
}

async function loadVendorApCostActualMinorByCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string
): Promise<Map<string, bigint>> {
  let q = supabase
    .from("finance_accounts_payable")
    .select("total_minor, currency_code")
    .eq("tenant_id", filters.tenantId)
    .eq("legal_entity_id", filters.legalEntityId)
    .not("issue_date", "is", null)
    .gte("issue_date", periodStart)
    .lt("issue_date", endExclusive)
    .in("status", [...FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES]);
  const prj = filters.projectId?.trim();
  if (prj) {
    q = q.eq("project_id", prj);
  }
  const vid = filters.vendorId?.trim();
  if (vid) {
    q = q.eq("vendor_id", vid);
  }
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({
    currency_code: normalizeFinanceCurrencyCode(r.currency_code as string | null),
    cents: Number(r.total_minor ?? 0),
  }));
  return sumByCurrency(rows);
}

async function loadEmployeePaymentRunActualMinorByCurrency(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  periodStart: string,
  endExclusive: string
): Promise<Map<string, bigint>> {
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
  if (runIds.length === 0) {
    return new Map();
  }

  const centsRows: { currency_code: string; cents: number }[] = [];
  const eid = filters.employeeId?.trim();
  const prj = filters.projectId?.trim();

  for (const part of chunkIds(runIds, 400)) {
    let itemQ = supabase
      .from("employee_payment_run_items")
      .select("amount_minor, currency_code")
      .eq("tenant_id", filters.tenantId)
      .eq("line_status", "included")
      .in("run_id", part);
    if (prj) {
      itemQ = itemQ.eq("project_id", prj);
    }
    if (eid) {
      itemQ = itemQ.eq("employee_id", eid);
    }
    const { data: itemRows, error: itemErr } = await itemQ;
    if (itemErr) throw itemErr;
    for (const r of itemRows ?? []) {
      centsRows.push({
        currency_code: normalizeFinanceCurrencyCode(r.currency_code as string | null),
        cents: Number(r.amount_minor ?? 0),
      });
    }
  }
  return sumByCurrency(centsRows);
}

export function mergeBudgetVsActualRows(
  planByCur: Map<string, bigint>,
  actualByCur: Map<string, bigint>
): BudgetVsActualCurrencyRow[] {
  const currencies = new Set([...planByCur.keys(), ...actualByCur.keys()]);
  const out: BudgetVsActualCurrencyRow[] = [];
  for (const currency_code of [...currencies].sort()) {
    const plan_minor = planByCur.get(currency_code) ?? BigInt(0);
    const actual_minor = actualByCur.get(currency_code) ?? BigInt(0);
    const variance_minor = actual_minor - plan_minor;
    const variance_pct =
      plan_minor !== BigInt(0)
        ? Number(variance_minor) / Number(plan_minor) * 100
        : null;
    out.push({
      currency_code,
      plan_minor,
      actual_minor,
      variance_minor,
      variance_pct,
    });
  }
  return out;
}

/**
 * FCMB1: führt Plan und vier Ist-Familien je Währung zusammen — ohne Quersumme, ohne Varianz über Familien.
 */
export function mergeSeparatedActualFamiliesRows(
  planByCur: Map<string, bigint>,
  invoiceByCur: Map<string, bigint>,
  cashByCur: Map<string, bigint>,
  vendorApByCur: Map<string, bigint>,
  feprByCur: Map<string, bigint>
): SeparatedActualFamiliesComparisonRow[] {
  const currencies = new Set<string>([
    ...planByCur.keys(),
    ...invoiceByCur.keys(),
    ...cashByCur.keys(),
    ...vendorApByCur.keys(),
    ...feprByCur.keys(),
  ]);
  const out: SeparatedActualFamiliesComparisonRow[] = [];
  for (const currency_code of [...currencies].sort()) {
    out.push({
      currency_code,
      plan_minor: planByCur.get(currency_code) ?? BigInt(0),
      invoice_issued_actual_minor: invoiceByCur.get(currency_code) ?? BigInt(0),
      cash_payment_actual_minor: cashByCur.get(currency_code) ?? BigInt(0),
      vendor_ap_cost_actual_minor: vendorApByCur.get(currency_code) ?? BigInt(0),
      employee_payment_run_actual_minor: feprByCur.get(currency_code) ?? BigInt(0),
    });
  }
  return out;
}

/**
 * FCMB1: Plan plus alle vier kanonischen Ist-Familien (FBAS1-Rechnung, FBCP1-Cash, FBVC1-AP, FBEP1-FEPR)
 * im gleichen Monat/Rechtsträger/Szenario/optional Projekt — semantisch getrennt, keine gemischte Ist-Zahl.
 */
export async function loadSeparatedActualFamiliesComparison(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters
): Promise<SeparatedActualFamiliesComparisonResult> {
  const bounds = resolveBudgetVsActualPeriodBounds(filters.yearMonth, filters.yearMonthEnd);
  if (!bounds) {
    return {
      period_start: "",
      period_end_exclusive: "",
      rows: [],
      locationCount: 0,
      vendorDimensionApplied: false,
      employeeDimensionApplied: false,
    };
  }
  const { periodStart, periodEndExclusive: endExclusive } = bounds;

  const locationIds = await loadLocationIdsForLegalEntity(
    supabase,
    filters.tenantId,
    filters.legalEntityId
  );
  const vendorDimensionApplied = Boolean(filters.vendorId?.trim());
  const employeeDimensionApplied = Boolean(filters.employeeId?.trim());

  const [planByCur, invoiceByCur, cashByCur, vendorApByCur, feprByCur] = await Promise.all([
    loadPlanMinorByCurrency(supabase, filters, periodStart, endExclusive),
    loadInvoiceRevenueMinorByCurrency(supabase, filters, periodStart, endExclusive, locationIds),
    loadCashPaymentActualMinorByCurrency(supabase, filters, periodStart, endExclusive, locationIds),
    loadVendorApCostActualMinorByCurrency(supabase, filters, periodStart, endExclusive),
    loadEmployeePaymentRunActualMinorByCurrency(supabase, filters, periodStart, endExclusive),
  ]);

  return {
    period_start: periodStart,
    period_end_exclusive: endExclusive,
    rows: mergeSeparatedActualFamiliesRows(
      planByCur,
      invoiceByCur,
      cashByCur,
      vendorApByCur,
      feprByCur
    ),
    locationCount: locationIds.length,
    vendorDimensionApplied,
    employeeDimensionApplied,
  };
}

/**
 * Lädt Plan- und Ist-Summen je Währung für den angegebenen Filter.
 * Ist nur für Rechnungen mit `location_id`, die zum Rechtsträger gehört (über `locations`).
 */
export async function loadBudgetVsActualComparison(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters
): Promise<BudgetVsActualComparisonResult> {
  const actualMode: BudgetVsActualActualMode = filters.actualMode ?? "invoice_issued";

  const bounds = resolveBudgetVsActualPeriodBounds(filters.yearMonth, filters.yearMonthEnd);
  if (!bounds) {
    return {
      period_start: "",
      period_end_exclusive: "",
      rows: [],
      locationCount: 0,
      actualUsesLocationBridge: false,
      actualMode,
    };
  }
  const { periodStart, periodEndExclusive: endExclusive } = bounds;

  const actualUsesLocationBridge =
    actualMode === "invoice_issued" || actualMode === "cash_payment";

  const locationIds = actualUsesLocationBridge
    ? await loadLocationIdsForLegalEntity(supabase, filters.tenantId, filters.legalEntityId)
    : [];

  const actualLoader =
    actualMode === "cash_payment"
      ? loadCashPaymentActualMinorByCurrency(supabase, filters, periodStart, endExclusive, locationIds)
      : actualMode === "vendor_ap_cost"
        ? loadVendorApCostActualMinorByCurrency(supabase, filters, periodStart, endExclusive)
        : actualMode === "employee_payment_run"
          ? loadEmployeePaymentRunActualMinorByCurrency(supabase, filters, periodStart, endExclusive)
          : loadInvoiceRevenueMinorByCurrency(supabase, filters, periodStart, endExclusive, locationIds);

  const [planByCur, actualByCur] = await Promise.all([
    loadPlanMinorByCurrency(supabase, filters, periodStart, endExclusive),
    actualLoader,
  ]);

  return {
    period_start: periodStart,
    period_end_exclusive: endExclusive,
    rows: mergeBudgetVsActualRows(planByCur, actualByCur),
    locationCount: locationIds.length,
    actualUsesLocationBridge,
    actualMode,
  };
}

/** Projektbezogene Read-only-Rollup (Commercials): Plan + Ist nur über `project_id`, Ist ohne LE-Zwischenschritt über Standorte. */
export async function loadProjectBudgetVsActualRollup(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  yearMonth: string,
  scenarioId: string
): Promise<{ rows: BudgetVsActualCurrencyRow[]; period_start: string } | null> {
  const periodStart = normalizePeriodStartFromYearMonth(yearMonth);
  if (!periodStart) return null;
  const endExclusive = periodEndExclusive(periodStart);
  if (!endExclusive) return null;

  const { data: planData, error: planErr } = await supabase
    .from("finance_plan_budget_lines")
    .select("plan_amount_minor, currency_code")
    .eq("tenant_id", tenantId)
    .eq("scenario_id", scenarioId)
    .eq("period_start", periodStart)
    .eq("project_id", projectId);
  if (planErr) throw planErr;

  const { data: invData, error: invErr } = await supabase
    .from("finance_invoices")
    .select("total_cents, currency_code")
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId)
    .not("issue_date", "is", null)
    .gte("issue_date", periodStart)
    .lt("issue_date", endExclusive)
    .in("status", [...FBAS1_INVOICE_REVENUE_STATUSES]);
  if (invErr) throw invErr;

  const planByCur = sumByCurrency(
    (planData ?? []).map((r) => ({
      currency_code: normalizeFinanceCurrencyCode(r.currency_code as string | null),
      cents: Number(r.plan_amount_minor),
    }))
  );
  const actualByCur = sumByCurrency(
    (invData ?? []).map((r) => ({
      currency_code: normalizeFinanceCurrencyCode(r.currency_code as string | null),
      cents: Number(r.total_cents ?? 0),
    }))
  );

  return {
    period_start: periodStart,
    rows: mergeBudgetVsActualRows(planByCur, actualByCur),
  };
}
