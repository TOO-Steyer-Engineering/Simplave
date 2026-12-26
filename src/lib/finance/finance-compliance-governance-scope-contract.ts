/**
 * Phase-0-Alignment — compile-time scope contract only.
 * No runtime governance behavior.
 *
 * @see docs/finance/FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md
 */

/**
 * Mögliche Zuschnitte des Compliance-/Governance-/Auditability-Blocks (Doku §2).
 * Preferred first-stage model is documented in the alignment markdown, not enforced here.
 */
export type GovernanceScopeDecisionVariant =
  | "auditability_and_traceability"
  | "approval_and_control_paths"
  | "governance_operations_hub";
