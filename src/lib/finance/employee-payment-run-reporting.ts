/**
 * FEPR4 — Reporting-Zusammenfassungen aus kanonischen Employee-Payment-Run-Zeilen (FEPR2/FEPR3).
 * Keine Queraggregation über Währungen; Summen strikt pro Währung der Positionszeile.
 *
 * @see docs/finance/FEPR4_FINANCE_EMPLOYEE_PAYMENT_RUN_REPORTING_VISIBILITY_EXPANSION.md
 */

import type {
  EmployeePaymentRunItemLineStatus,
  EmployeePaymentRunStatus,
  EmployeePaymentRunWithItems,
} from "@/lib/finance/employee-payment-run-read-model";
import { normalizeFinanceCurrencyCode } from "@/lib/finance/finance-currency-aggregation";

export type EmployeePaymentRunListSummary = {
  runCount: number;
  runsByStatus: Record<EmployeePaymentRunStatus, number>;
  totalItemLines: number;
  itemLinesIncluded: number;
  itemLinesVoided: number;
  /** Summen amount_minor nur für Zeilen line_status=included, gruppiert nach item.currency_code */
  includedTotalsMinorByCurrency: ReadonlyMap<string, bigint>;
  /** Summen für voided-Zeilen, pro item.currency_code */
  voidedTotalsMinorByCurrency: ReadonlyMap<string, bigint>;
};

const ZERO_STATUSES: Record<EmployeePaymentRunStatus, number> = {
  draft: 0,
  prepared: 0,
  posted_exported: 0,
  completed: 0,
  voided: 0,
};

function addMinor(map: Map<string, bigint>, currency: string, minor: bigint): void {
  const c = normalizeFinanceCurrencyCode(currency);
  map.set(c, (map.get(c) ?? BigInt(0)) + minor);
}

export function buildEmployeePaymentRunListSummary(
  runs: readonly EmployeePaymentRunWithItems[]
): EmployeePaymentRunListSummary {
  const runsByStatus = { ...ZERO_STATUSES };
  let totalItemLines = 0;
  let itemLinesIncluded = 0;
  let itemLinesVoided = 0;
  const includedTotals = new Map<string, bigint>();
  const voidedTotals = new Map<string, bigint>();

  for (const run of runs) {
    runsByStatus[run.status] += 1;
    for (const it of run.items) {
      totalItemLines += 1;
      const st: EmployeePaymentRunItemLineStatus = it.line_status;
      if (st === "included") {
        itemLinesIncluded += 1;
        addMinor(includedTotals, it.currency_code, it.amount_minor);
      } else {
        itemLinesVoided += 1;
        addMinor(voidedTotals, it.currency_code, it.amount_minor);
      }
    }
  }

  return {
    runCount: runs.length,
    runsByStatus,
    totalItemLines,
    itemLinesIncluded,
    itemLinesVoided,
    includedTotalsMinorByCurrency: includedTotals,
    voidedTotalsMinorByCurrency: voidedTotals,
  };
}

export type EmployeePaymentRunDetailReportingSummary = {
  itemLinesIncluded: number;
  itemLinesVoided: number;
  includedTotalsMinorByCurrency: ReadonlyMap<string, bigint>;
  voidedTotalsMinorByCurrency: ReadonlyMap<string, bigint>;
};

export function buildEmployeePaymentRunDetailReportingSummary(
  run: EmployeePaymentRunWithItems
): EmployeePaymentRunDetailReportingSummary {
  const s = buildEmployeePaymentRunListSummary([run]);
  return {
    itemLinesIncluded: s.itemLinesIncluded,
    itemLinesVoided: s.itemLinesVoided,
    includedTotalsMinorByCurrency: s.includedTotalsMinorByCurrency,
    voidedTotalsMinorByCurrency: s.voidedTotalsMinorByCurrency,
  };
}
