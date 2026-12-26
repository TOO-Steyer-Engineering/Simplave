/**
 * OPS_OPTIONAL_AUTO_04: Pure helpers for preview bundles, batch outcomes,
 * partial-failure grouping, reminder convenience, and convenience badge.
 */

import type {
  ActionPreviewBundle,
  BatchResultSummary,
  PartialFailureGroup,
  ReminderConvenienceSummary,
  ConvenienceBadge,
} from "./document-operations-comfort-types";

export function buildActionPreviewBundle(
  actionType: string,
  itemCount: number,
  blockedCount: number,
  canProceed: boolean
): ActionPreviewBundle {
  return { actionType, itemCount, blockedCount, canProceed };
}

export function summarizeBatchOutcome(
  success: number,
  blocked: number,
  skipped: number,
  failed: number,
  approvalRequired: number
): BatchResultSummary {
  return { successCount: success, blockedCount: blocked, skippedCount: skipped, failedCount: failed, approvalRequiredCount: approvalRequired };
}

export function groupPartialFailures(
  failures: Array<{ reason: string; itemId: string }>
): PartialFailureGroup[] {
  const byReason = new Map<string, string[]>();
  for (const f of failures) {
    const arr = byReason.get(f.reason) ?? [];
    arr.push(f.itemId);
    byReason.set(f.reason, arr);
  }
  return Array.from(byReason.entries()).map(([reason, itemIds]) => ({
    reason,
    count: itemIds.length,
    itemIds,
  }));
}

export function buildReminderConvenienceSummary(
  pendingCount: number,
  overdueCount: number,
  nextDueLabel: string | null
): ReminderConvenienceSummary {
  return { pendingCount, overdueCount, nextDueLabel };
}

export function computeConvenienceBadge(summary: BatchResultSummary): ConvenienceBadge {
  if (summary.failedCount > 0 || summary.blockedCount > 0) return "blocked";
  if (summary.approvalRequiredCount > 0 || summary.skippedCount > 0) return "attention";
  return "ok";
}
