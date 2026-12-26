/**
 * FEPR4 — Parse/Validierung kanonischer Listenfilter (Typen in employee-payment-run-read-model).
 */

import { Routes } from "@/lib/routes";
import type { EmployeePaymentRunListFilters } from "@/lib/finance/employee-payment-run-read-model";
import type { EmployeePaymentRunStatus } from "@/lib/finance/employee-payment-run-read-model";
import { isEmployeePaymentRunStatus } from "@/lib/finance/employee-payment-run-read-model";

function nonEmpty(s: string | undefined): string | undefined {
  const t = s?.trim();
  return t && t.length > 0 ? t : undefined;
}

/** Entfernt % und _ aus Nutzereingabe für ilike. */
export function sanitizeRunNumberContains(raw: string): string {
  return raw.trim().replace(/[%_]/g, "");
}

export function parseEmployeePaymentRunListFilters(
  sp: Record<string, string | string[] | undefined>
): EmployeePaymentRunListFilters {
  const one = (k: string): string | undefined => {
    const v = sp[k];
    if (Array.isArray(v)) return nonEmpty(v[0]);
    return nonEmpty(v);
  };

  const statusRaw = one("status");
  const status =
    statusRaw && isEmployeePaymentRunStatus(statusRaw) ? (statusRaw as EmployeePaymentRunStatus) : undefined;

  const runRaw = one("run_q");
  const run_number_contains = runRaw ? sanitizeRunNumberContains(runRaw) : undefined;

  const out: EmployeePaymentRunListFilters = {};
  if (status) out.status = status;
  const le = one("legal_entity_id");
  if (le) out.legal_entity_id = le;
  if (run_number_contains && run_number_contains.length > 0) out.run_number_contains = run_number_contains;

  const cf = one("covered_from");
  const ct = one("covered_to");
  if (cf) out.covered_from = cf;
  if (ct) out.covered_to = ct;

  const pf = one("payment_from");
  const pt = one("payment_to");
  if (pf) out.payment_from = pf;
  if (pt) out.payment_to = pt;

  const emp = one("employee_id");
  if (emp) out.employee_id = emp;

  return out;
}

export function hasActiveEmployeePaymentRunListFilters(f: EmployeePaymentRunListFilters): boolean {
  return Object.keys(f).length > 0;
}

export function serializeEmployeePaymentRunListFilters(
  f: EmployeePaymentRunListFilters,
): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.status) sp.set("status", f.status);
  if (f.legal_entity_id) sp.set("legal_entity_id", f.legal_entity_id);
  if (f.run_number_contains) sp.set("run_q", f.run_number_contains);
  if (f.covered_from) sp.set("covered_from", f.covered_from);
  if (f.covered_to) sp.set("covered_to", f.covered_to);
  if (f.payment_from) sp.set("payment_from", f.payment_from);
  if (f.payment_to) sp.set("payment_to", f.payment_to);
  if (f.employee_id) sp.set("employee_id", f.employee_id);
  return sp;
}

export function buildEmployeePaymentRunListHref(f: EmployeePaymentRunListFilters): string {
  const sp = serializeEmployeePaymentRunListFilters(f);
  const qs = sp.toString();
  return qs ? `${Routes.finance.employeePaymentRuns}?${qs}` : Routes.finance.employeePaymentRuns;
}

export function buildEmployeePaymentRunVisibilityHref(f: EmployeePaymentRunListFilters): string {
  const sp = serializeEmployeePaymentRunListFilters(f);
  const qs = sp.toString();
  return qs
    ? `${Routes.finance.employeePaymentRunVisibility}?${qs}`
    : Routes.finance.employeePaymentRunVisibility;
}

export const EMPLOYEE_PAYMENT_RUN_HUB_BASE_ROUTES = [
  Routes.finance.employeePaymentRuns,
  Routes.finance.employeePaymentRunVisibility,
] as const;

function matchesEmployeePaymentRunHubPath(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function isEmployeePaymentRunHubPath(pathname: string): boolean {
  return EMPLOYEE_PAYMENT_RUN_HUB_BASE_ROUTES.some((base) =>
    matchesEmployeePaymentRunHubPath(pathname, base),
  );
}

/** Hub-Tab-Ziel mit gleichen Listenfiltern (MA-Läufe ↔ MA-Sicht). */
export function resolveEmployeePaymentRunHubHref(
  targetBase: string,
  searchParams: URLSearchParams,
): string {
  const filters = parseEmployeePaymentRunListFilters(
    Object.fromEntries(searchParams.entries()),
  );
  if (targetBase === Routes.finance.employeePaymentRuns) {
    return buildEmployeePaymentRunListHref(filters);
  }
  if (targetBase === Routes.finance.employeePaymentRunVisibility) {
    return buildEmployeePaymentRunVisibilityHref(filters);
  }
  return targetBase;
}

export function validateEmployeePaymentRunListFilters(f: EmployeePaymentRunListFilters): {
  ok: true;
} | { ok: false; errorKey: "invalid_covered_period" | "invalid_payment_period" } {
  if (f.covered_from && f.covered_to && f.covered_from > f.covered_to) {
    return { ok: false, errorKey: "invalid_covered_period" };
  }
  if (f.payment_from && f.payment_to && f.payment_from > f.payment_to) {
    return { ok: false, errorKey: "invalid_payment_period" };
  }
  return { ok: true };
}
