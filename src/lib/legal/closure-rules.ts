/**
 * P2.9: Compliance Closure Rules – wann ein Fall als abgeschlossen gilt
 * Spec: p2_9_approval_policies_resolution_workflow_compliance_closure
 *
 * Closure logisch von Snapshot, Review, Export getrennt.
 */

import type { ResolutionStatus } from "./resolution-workflow";

/** Prüft ob ein Fall fachlich abgeschlossen (closed) ist */
export function isCaseClosed(resolutionStatus: ResolutionStatus): boolean {
  return resolutionStatus === "closed";
}

/** Closure-Kriterien: wann ist Closure erlaubt? */
export function canClose(
  resolutionStatus: ResolutionStatus,
  hasDocumentedReason: boolean
): boolean {
  if (resolutionStatus !== "confirmed" && resolutionStatus !== "exception_granted") {
    return false;
  }
  if (resolutionStatus === "exception_granted" && !hasDocumentedReason) {
    return false;
  }
  return true;
}

/** Reopen-Kriterien: wann ist Reopen erlaubt? */
export function canReopen(resolutionStatus: ResolutionStatus): boolean {
  return resolutionStatus === "rejected" || resolutionStatus === "closed";
}
