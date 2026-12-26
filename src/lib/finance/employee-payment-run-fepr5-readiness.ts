/**
 * FEPR5 — Readiness/Validierung für Übergänge zu posted_exported und completed (kanonische FEPR2-Zeilen).
 * Keine Payroll- oder Bank-Ausführungswahrheit; nur strukturelle Vollständigkeit.
 *
 * @see docs/finance/FEPR5_FINANCE_EMPLOYEE_PAYMENT_RUN_POSTING_EXPORT_COMPLETION_POLISH.md
 */

import type { EmployeePaymentRunStatus, EmployeePaymentRunWithItems } from "@/lib/finance/employee-payment-run-read-model";

export const EMPLOYEE_PAYMENT_RUN_FEPR5_VERSION = "fepr5_posting_polish_v1" as const;

/** Blockiergründe für erzwungene Übergänge (URL-/i18n-Schlüssel ohne Präfix). */
export type EmployeePaymentRunTransitionBlockReason =
  | "posted_requires_payment_date"
  | "posted_requires_included_line"
  | "posted_requires_positive_included_total"
  | "completed_requires_included_line"
  | "completed_requires_positive_included_total";

function sumIncludedMinor(run: EmployeePaymentRunWithItems): bigint {
  let s = BigInt(0);
  for (const it of run.items) {
    if (it.line_status === "included") {
      s += it.amount_minor;
    }
  }
  return s;
}

function includedLineCount(run: EmployeePaymentRunWithItems): number {
  return run.items.filter((i) => i.line_status === "included").length;
}

/**
 * Prüft, ob ein Übergang zu `to` (von `run.status` aus) den kanonischen Mindestregeln genügt.
 * Nur für prepared→posted_exported und posted_exported→completed; andere bleiben bei reiner FEPR3-Matrix.
 */
export function validateCanonicalTransitionReadiness(
  run: EmployeePaymentRunWithItems,
  to: EmployeePaymentRunStatus
): { ok: true } | { ok: false; reason: EmployeePaymentRunTransitionBlockReason } {
  if (to === "posted_exported" && run.status === "prepared") {
    if (run.payment_date == null || run.payment_date.trim() === "") {
      return { ok: false, reason: "posted_requires_payment_date" };
    }
    if (includedLineCount(run) < 1) {
      return { ok: false, reason: "posted_requires_included_line" };
    }
    if (sumIncludedMinor(run) <= BigInt(0)) {
      return { ok: false, reason: "posted_requires_positive_included_total" };
    }
    return { ok: true };
  }

  if (to === "completed" && run.status === "posted_exported") {
    if (includedLineCount(run) < 1) {
      return { ok: false, reason: "completed_requires_included_line" };
    }
    if (sumIncludedMinor(run) <= BigInt(0)) {
      return { ok: false, reason: "completed_requires_positive_included_total" };
    }
    return { ok: true };
  }

  return { ok: true };
}

/** Minimales JSON-Snapshot-Objekt für interne Übergabe/Export-Vorschau — keine Bankausführung. */
export type EmployeePaymentRunExportPreviewPayload = {
  meta: {
    schema: "fepr5_employee_payment_run_export_preview_v1";
    workflow: typeof EMPLOYEE_PAYMENT_RUN_FEPR5_VERSION;
  };
  run: {
    id: string;
    run_number: string;
    status: EmployeePaymentRunStatus;
    legal_entity_id: string;
    covered_period_start: string;
    covered_period_end: string;
    payment_date: string | null;
    currency_code: string;
  };
  items: ReadonlyArray<{
    id: string;
    employee_id: string;
    amount_minor: string;
    currency_code: string;
    line_status: string;
    /** FPCF1 / FPAU1: explicit line project allocation; omitted in snapshot when null. */
    project_id: string | null;
  }>;
};

export function buildEmployeePaymentRunExportPreviewPayload(
  run: EmployeePaymentRunWithItems
): EmployeePaymentRunExportPreviewPayload {
  return {
    meta: {
      schema: "fepr5_employee_payment_run_export_preview_v1",
      workflow: EMPLOYEE_PAYMENT_RUN_FEPR5_VERSION,
    },
    run: {
      id: run.id,
      run_number: run.run_number,
      status: run.status,
      legal_entity_id: run.legal_entity_id,
      covered_period_start: run.covered_period_start,
      covered_period_end: run.covered_period_end,
      payment_date: run.payment_date,
      currency_code: run.currency_code,
    },
    items: run.items.map((it) => ({
      id: it.id,
      employee_id: it.employee_id,
      amount_minor: it.amount_minor.toString(),
      currency_code: it.currency_code,
      line_status: it.line_status,
      project_id: it.project_id,
    })),
  };
}
