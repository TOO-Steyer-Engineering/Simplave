/**
 * A11c — Cross-scope delivery guards (pure). Aligns A10 in-app delivery with suppression and A11b workflow-dismissed.
 */

import type { FinanceSteeringWorkflowStatus } from "./finance-steering-workflow";

export function financeSteeringShouldSkipInAppDelivery(args: {
  readonly suppressionDismissActive: boolean;
  readonly suppressionCooldownActive: boolean;
  readonly workflowStatus: FinanceSteeringWorkflowStatus | null;
}): boolean {
  if (args.suppressionDismissActive) return true;
  if (args.suppressionCooldownActive) return true;
  if (args.workflowStatus === "dismissed") return true;
  return false;
}
