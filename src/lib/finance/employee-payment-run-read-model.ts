/**
 * FEPR2 — Read-Model für kanonische Employee-Payment-Runs (`employee_payment_runs` + `employee_payment_run_items`).
 *
 * Keine Ableitung aus vendor_payment_runs, finance_payments oder Forecast-Tabellen.
 *
 * @see docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeFinanceCurrencyCode } from "@/lib/finance/finance-currency-aggregation";
import { loadProjectLabelsByIds } from "@/lib/finance/finance-project-allocation-tenant";

export type EmployeePaymentRunStatus =
  | "draft"
  | "prepared"
  | "posted_exported"
  | "completed"
  | "voided";

export type EmployeePaymentRunItemLineStatus = "included" | "voided";

export type EmployeePaymentRunRow = {
  id: string;
  tenant_id: string;
  legal_entity_id: string;
  legal_entity_name: string | null;
  run_number: string;
  status: EmployeePaymentRunStatus;
  covered_period_start: string;
  covered_period_end: string;
  payment_date: string | null;
  currency_code: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type EmployeePaymentRunItemRow = {
  id: string;
  tenant_id: string;
  run_id: string;
  employee_id: string;
  employee_label: string;
  amount_minor: bigint;
  currency_code: string;
  line_status: EmployeePaymentRunItemLineStatus;
  hr_source_reference: string | null;
  /** FPCF1: optional explicit project; null = not project-allocated on this line. */
  project_id: string | null;
  /** Display label when project_id is set (same tenant). */
  project_label: string | null;
  created_at: string;
};

export type EmployeePaymentRunWithItems = EmployeePaymentRunRow & {
  items: readonly EmployeePaymentRunItemRow[];
};

function toBigIntMinor(v: unknown): bigint {
  if (typeof v === "bigint") return v;
  if (typeof v === "number" && Number.isFinite(v)) return BigInt(Math.trunc(v));
  const s = String(v ?? "0").trim();
  if (s === "") return BigInt(0);
  return BigInt(s);
}

export function isEmployeePaymentRunStatus(s: string): s is EmployeePaymentRunStatus {
  return (
    s === "draft" ||
    s === "prepared" ||
    s === "posted_exported" ||
    s === "completed" ||
    s === "voided"
  );
}

function isRunStatus(s: string): s is EmployeePaymentRunStatus {
  return isEmployeePaymentRunStatus(s);
}

function isLineStatus(s: string): s is EmployeePaymentRunItemLineStatus {
  return s === "included" || s === "voided";
}

function employeeLabelFromRow(r: { first_name: string | null; last_name: string | null }): string {
  const fn = r.first_name?.trim() ?? "";
  const ln = r.last_name?.trim() ?? "";
  const a = [fn, ln].filter((x) => x.length > 0);
  return a.length > 0 ? a.join(" ") : "—";
}

export type ListEmployeePaymentRunsResult = {
  runs: readonly EmployeePaymentRunWithItems[];
  load_error: string | null;
};

/** FEPR4 — nur kanonische Felder + employee_id über Positionszeilen */
export type EmployeePaymentRunListFilters = {
  status?: EmployeePaymentRunStatus;
  legal_entity_id?: string;
  run_number_contains?: string;
  covered_from?: string;
  covered_to?: string;
  payment_from?: string;
  payment_to?: string;
  employee_id?: string;
};

function hasActiveEmployeePaymentRunListFilters(f: EmployeePaymentRunListFilters): boolean {
  return Object.keys(f).length > 0;
}

export async function listEmployeePaymentRunsWithItems(
  supabase: SupabaseClient,
  tenantId: string,
  filters?: EmployeePaymentRunListFilters | null
): Promise<ListEmployeePaymentRunsResult> {
  const f = filters ?? undefined;
  const limit = f && hasActiveEmployeePaymentRunListFilters(f) ? 500 : 100;

  let runIdsByEmployee: string[] | null = null;
  if (f?.employee_id) {
    const er = await supabase
      .from("employee_payment_run_items")
      .select("run_id")
      .eq("tenant_id", tenantId)
      .eq("employee_id", f.employee_id);
    if (er.error) {
      return { runs: [], load_error: er.error.message };
    }
    const ids = [...new Set((er.data ?? []).map((row) => String((row as { run_id: string }).run_id)))];
    if (ids.length === 0) {
      return { runs: [], load_error: null };
    }
    runIdsByEmployee = ids;
  }

  let runQuery = supabase
    .from("employee_payment_runs")
    .select(
      "id, tenant_id, legal_entity_id, run_number, status, covered_period_start, covered_period_end, payment_date, currency_code, notes, created_at, updated_at"
    )
    .eq("tenant_id", tenantId);

  if (runIdsByEmployee) {
    runQuery = runQuery.in("id", runIdsByEmployee);
  }
  if (f?.status) {
    runQuery = runQuery.eq("status", f.status);
  }
  if (f?.legal_entity_id) {
    runQuery = runQuery.eq("legal_entity_id", f.legal_entity_id);
  }
  if (f?.run_number_contains && f.run_number_contains.length > 0) {
    runQuery = runQuery.ilike("run_number", `%${f.run_number_contains}%`);
  }
  if (f?.covered_from && f?.covered_to) {
    runQuery = runQuery
      .lte("covered_period_start", f.covered_to)
      .gte("covered_period_end", f.covered_from);
  } else if (f?.covered_from) {
    runQuery = runQuery.gte("covered_period_end", f.covered_from);
  } else if (f?.covered_to) {
    runQuery = runQuery.lte("covered_period_start", f.covered_to);
  }
  if (f?.payment_from || f?.payment_to) {
    runQuery = runQuery.not("payment_date", "is", null);
    if (f.payment_from) {
      runQuery = runQuery.gte("payment_date", f.payment_from);
    }
    if (f.payment_to) {
      runQuery = runQuery.lte("payment_date", f.payment_to);
    }
  }

  const runRes = await runQuery.order("created_at", { ascending: false }).limit(limit);

  if (runRes.error) {
    return { runs: [], load_error: runRes.error.message };
  }

  const rawRuns = (runRes.data ?? []) as Record<string, unknown>[];
  if (rawRuns.length === 0) {
    return { runs: [], load_error: null };
  }

  const legalIds = [...new Set(rawRuns.map((r) => String(r.legal_entity_id ?? "")).filter(Boolean))];
  const leRes = await supabase
    .from("hr_core_legal_entities")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .in("id", legalIds);

  if (leRes.error) {
    return { runs: [], load_error: leRes.error.message };
  }

  const leNameById = new Map<string, string | null>();
  for (const le of leRes.data ?? []) {
    const row = le as { id: string; name: string | null };
    leNameById.set(row.id, row.name ?? null);
  }

  const runIds = rawRuns.map((r) => String(r.id ?? ""));
  const itemsRes = await supabase
    .from("employee_payment_run_items")
    .select(
      "id, tenant_id, run_id, employee_id, amount_minor, currency_code, line_status, hr_source_reference, project_id, created_at"
    )
    .eq("tenant_id", tenantId)
    .in("run_id", runIds)
    .order("created_at", { ascending: true });

  if (itemsRes.error) {
    return { runs: [], load_error: itemsRes.error.message };
  }

  const rawItems = (itemsRes.data ?? []) as Record<string, unknown>[];
  const projectIdsForLabels = [
    ...new Set(
      rawItems.map((i) => (i.project_id == null ? null : String(i.project_id))).filter(
        (x): x is string => x !== null && x !== ""
      )
    ),
  ];
  const projectLabelMap = await loadProjectLabelsByIds(supabase, tenantId, projectIdsForLabels);
  const empIds = [...new Set(rawItems.map((i) => String(i.employee_id ?? "")).filter(Boolean))];
  const empRes =
    empIds.length > 0
      ? await supabase
          .from("hr_core_employees")
          .select("id, first_name, last_name")
          .eq("tenant_id", tenantId)
          .in("id", empIds)
      : { data: [], error: null };

  if (empRes.error) {
    return { runs: [], load_error: empRes.error.message };
  }

  const empLabelById = new Map<string, string>();
  for (const e of empRes.data ?? []) {
    const row = e as { id: string; first_name: string | null; last_name: string | null };
    empLabelById.set(row.id, employeeLabelFromRow(row));
  }

  const itemsByRun = new Map<string, EmployeePaymentRunItemRow[]>();
  for (const ir of rawItems) {
    const ls = String(ir.line_status ?? "");
    if (!isLineStatus(ls)) {
      return { runs: [], load_error: `employee_payment_run_items: unexpected line_status ${ls}` };
    }
    const rid = String(ir.run_id ?? "");
    const eid = String(ir.employee_id ?? "");
    const pid = ir.project_id == null ? null : String(ir.project_id);
    const item: EmployeePaymentRunItemRow = {
      id: String(ir.id ?? ""),
      tenant_id: String(ir.tenant_id ?? ""),
      run_id: rid,
      employee_id: eid,
      employee_label: empLabelById.get(eid) ?? "—",
      amount_minor: toBigIntMinor(ir.amount_minor),
      currency_code: normalizeFinanceCurrencyCode(ir.currency_code as string | null | undefined),
      line_status: ls,
      hr_source_reference: ir.hr_source_reference == null ? null : String(ir.hr_source_reference),
      project_id: pid,
      project_label: pid ? projectLabelMap.get(pid) ?? pid : null,
      created_at: String(ir.created_at ?? ""),
    };
    const arr = itemsByRun.get(rid) ?? [];
    arr.push(item);
    itemsByRun.set(rid, arr);
  }

  const runsOut: EmployeePaymentRunWithItems[] = [];
  for (const row of rawRuns) {
    const statusRaw = String(row.status ?? "");
    if (!isRunStatus(statusRaw)) {
      return { runs: [], load_error: `employee_payment_runs: unexpected status ${statusRaw}` };
    }
    const id = String(row.id ?? "");
    const leId = String(row.legal_entity_id ?? "");
    runsOut.push({
      id,
      tenant_id: String(row.tenant_id ?? ""),
      legal_entity_id: leId,
      legal_entity_name: leNameById.get(leId) ?? null,
      run_number: String(row.run_number ?? ""),
      status: statusRaw,
      covered_period_start: String(row.covered_period_start ?? ""),
      covered_period_end: String(row.covered_period_end ?? ""),
      payment_date: row.payment_date == null ? null : String(row.payment_date),
      currency_code: normalizeFinanceCurrencyCode(row.currency_code as string | null | undefined),
      notes: row.notes == null ? null : String(row.notes),
      created_at: String(row.created_at ?? ""),
      updated_at: String(row.updated_at ?? ""),
      items: itemsByRun.get(id) ?? [],
    });
  }

  return { runs: runsOut, load_error: null };
}

/**
 * Single run with items for detail views (same canonical shape as list rows).
 */
export async function getEmployeePaymentRunWithItemsById(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{ run: EmployeePaymentRunWithItems | null; load_error: string | null }> {
  const runRes = await supabase
    .from("employee_payment_runs")
    .select(
      "id, tenant_id, legal_entity_id, run_number, status, covered_period_start, covered_period_end, payment_date, currency_code, notes, created_at, updated_at"
    )
    .eq("tenant_id", tenantId)
    .eq("id", runId)
    .maybeSingle();

  if (runRes.error) {
    return { run: null, load_error: runRes.error.message };
  }
  const row = runRes.data as Record<string, unknown> | null;
  if (!row) {
    return { run: null, load_error: null };
  }

  const statusRaw = String(row.status ?? "");
  if (!isRunStatus(statusRaw)) {
    return { run: null, load_error: `employee_payment_runs: unexpected status ${statusRaw}` };
  }

  const id = String(row.id ?? "");
  const leId = String(row.legal_entity_id ?? "");

  const leRes = await supabase
    .from("hr_core_legal_entities")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .eq("id", leId)
    .maybeSingle();

  if (leRes.error) {
    return { run: null, load_error: leRes.error.message };
  }

  const leRow = leRes.data as { id: string; name: string | null } | null;
  const legal_entity_name = leRow?.name ?? null;

  const itemsRes = await supabase
    .from("employee_payment_run_items")
    .select(
      "id, tenant_id, run_id, employee_id, amount_minor, currency_code, line_status, hr_source_reference, project_id, created_at"
    )
    .eq("tenant_id", tenantId)
    .eq("run_id", id)
    .order("created_at", { ascending: true });

  if (itemsRes.error) {
    return { run: null, load_error: itemsRes.error.message };
  }

  const rawItems = (itemsRes.data ?? []) as Record<string, unknown>[];
  const projectIdsForLabels = [
    ...new Set(
      rawItems.map((i) => (i.project_id == null ? null : String(i.project_id))).filter(
        (x): x is string => x !== null && x !== ""
      )
    ),
  ];
  const projectLabelMap = await loadProjectLabelsByIds(supabase, tenantId, projectIdsForLabels);
  const empIds = [...new Set(rawItems.map((i) => String(i.employee_id ?? "")).filter(Boolean))];
  const empRes =
    empIds.length > 0
      ? await supabase
          .from("hr_core_employees")
          .select("id, first_name, last_name")
          .eq("tenant_id", tenantId)
          .in("id", empIds)
      : { data: [], error: null };

  if (empRes.error) {
    return { run: null, load_error: empRes.error.message };
  }

  const empLabelById = new Map<string, string>();
  for (const e of empRes.data ?? []) {
    const er = e as { id: string; first_name: string | null; last_name: string | null };
    empLabelById.set(er.id, employeeLabelFromRow(er));
  }

  const itemsOut: EmployeePaymentRunItemRow[] = [];
  for (const ir of rawItems) {
    const ls = String(ir.line_status ?? "");
    if (!isLineStatus(ls)) {
      return { run: null, load_error: `employee_payment_run_items: unexpected line_status ${ls}` };
    }
    const eid = String(ir.employee_id ?? "");
    const pid = ir.project_id == null ? null : String(ir.project_id);
    itemsOut.push({
      id: String(ir.id ?? ""),
      tenant_id: String(ir.tenant_id ?? ""),
      run_id: String(ir.run_id ?? ""),
      employee_id: eid,
      employee_label: empLabelById.get(eid) ?? "—",
      amount_minor: toBigIntMinor(ir.amount_minor),
      currency_code: normalizeFinanceCurrencyCode(ir.currency_code as string | null | undefined),
      line_status: ls,
      hr_source_reference: ir.hr_source_reference == null ? null : String(ir.hr_source_reference),
      project_id: pid,
      project_label: pid ? projectLabelMap.get(pid) ?? pid : null,
      created_at: String(ir.created_at ?? ""),
    });
  }

  const run: EmployeePaymentRunWithItems = {
    id,
    tenant_id: String(row.tenant_id ?? ""),
    legal_entity_id: leId,
    legal_entity_name,
    run_number: String(row.run_number ?? ""),
    status: statusRaw,
    covered_period_start: String(row.covered_period_start ?? ""),
    covered_period_end: String(row.covered_period_end ?? ""),
    payment_date: row.payment_date == null ? null : String(row.payment_date),
    currency_code: normalizeFinanceCurrencyCode(row.currency_code as string | null | undefined),
    notes: row.notes == null ? null : String(row.notes),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    items: itemsOut,
  };

  return { run, load_error: null };
}
