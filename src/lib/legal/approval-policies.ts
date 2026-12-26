/**
 * P2.9: Approval Policies – verbindliche Freigabe- und Entscheidungsregeln
 * Spec: p2_9_approval_policies_resolution_workflow_compliance_closure
 *
 * Baut auf legal.admin auf. Keine Parallelrechte.
 */

export type ApprovalAction =
  | "confirm"
  | "approve_closure"
  | "grant_exception"
  | "reject_exception"
  | "escalate"
  | "close_case"
  | "reopen_case";

export type CaseType = "snapshot_review" | "exception" | "campaign";

/** Prüft ob eine Approval-Aktion für einen Falltyp erlaubt ist (legal.admin vorausgesetzt) */
export function isApprovalActionAllowed(
  action: ApprovalAction,
  caseType: CaseType,
  currentResolutionStatus: string
): boolean {
  const allowed: Record<string, ApprovalAction[]> = {
    open: ["confirm", "grant_exception", "reject_exception", "escalate"],
    in_review: ["confirm", "grant_exception", "reject_exception", "escalate"],
    confirmed: ["approve_closure", "close_case"],
    exception_granted: ["approve_closure", "close_case"],
    rejected: ["reopen_case"],
    closed: ["reopen_case"],
  };
  const actions = allowed[currentResolutionStatus] ?? allowed.open;
  return actions.includes(action);
}

/** Prüft ob Closure für aktuellen Status erlaubt ist */
export function isClosureAllowed(currentResolutionStatus: string): boolean {
  return ["confirmed", "exception_granted"].includes(currentResolutionStatus);
}

/** Prüft ob Reopen erlaubt ist */
export function isReopenAllowed(currentResolutionStatus: string): boolean {
  return ["rejected", "closed"].includes(currentResolutionStatus);
}
