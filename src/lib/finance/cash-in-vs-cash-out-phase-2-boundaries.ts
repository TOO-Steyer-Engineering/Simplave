/**
 * Phase-2-Vergleich — rein prüfbare Grenzen (keine Netto-KPIs, getrennte Zeitanker).
 * Siehe docs/finance/CASH_IN_VS_CASH_OUT_PHASE_2.md
 */

import type { ApLiabilitiesSteeringProcessAmount } from "./ap-liabilities-steering-service";

export function phase2ProcessMovementAnchorsArePairwiseDistinct(
  cashOutExecuted: ApLiabilitiesSteeringProcessAmount,
  plannedOutflow: ApLiabilitiesSteeringProcessAmount,
  expensesRecorded: ApLiabilitiesSteeringProcessAmount
): boolean {
  const a = cashOutExecuted.timeWindowAnchor;
  const b = plannedOutflow.timeWindowAnchor;
  const c = expensesRecorded.timeWindowAnchor;
  if (!a || !b || !c) return false;
  return a !== b && b !== c && a !== c;
}
