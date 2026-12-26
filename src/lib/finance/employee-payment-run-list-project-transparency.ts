/**
 * PLCA1 P4 — Ehrliche Projekttransparenz in der FEPR-Run-Liste (project_id nur auf Positionszeilen).
 * Keine erfundene Run-Level-project_id.
 */

import type { EmployeePaymentRunItemLineStatus } from "@/lib/finance/employee-payment-run-read-model";

export type FeprListProjectTransparencyI18n =
  | { key: "finance.fepr4.listProjectLinesEmpty" }
  | { key: "finance.fepr4.listProjectLinesOnlyVoided"; params: { voided: number } }
  | {
      key: "finance.fepr4.listProjectLinesNoneAllocated";
      params: { included: number; voided: number };
    }
  | {
      key: "finance.fepr4.listProjectLinesAllAllocated";
      params: { included: number; distinct: number; voided: number };
    }
  | {
      key: "finance.fepr4.listProjectLinesMixed";
      params: {
        included: number;
        with_project: number;
        without_project: number;
        distinct: number;
        voided: number;
      };
    };

export function feprListProjectTransparencyI18n(
  items: readonly { line_status: EmployeePaymentRunItemLineStatus; project_id: string | null }[]
): FeprListProjectTransparencyI18n {
  if (items.length === 0) {
    return { key: "finance.fepr4.listProjectLinesEmpty" };
  }
  const voided = items.filter((i) => i.line_status === "voided").length;
  const included = items.filter((i) => i.line_status === "included");
  if (included.length === 0) {
    return { key: "finance.fepr4.listProjectLinesOnlyVoided", params: { voided } };
  }
  const withProj = included.filter((i) => i.project_id != null);
  const withoutProj = included.length - withProj.length;
  const distinct = new Set(withProj.map((i) => i.project_id as string)).size;
  if (withProj.length === 0) {
    return {
      key: "finance.fepr4.listProjectLinesNoneAllocated",
      params: { included: included.length, voided },
    };
  }
  if (withoutProj === 0) {
    return {
      key: "finance.fepr4.listProjectLinesAllAllocated",
      params: { included: included.length, distinct, voided },
    };
  }
  return {
    key: "finance.fepr4.listProjectLinesMixed",
    params: {
      included: included.length,
      with_project: withProj.length,
      without_project: withoutProj,
      distinct,
      voided,
    },
  };
}
