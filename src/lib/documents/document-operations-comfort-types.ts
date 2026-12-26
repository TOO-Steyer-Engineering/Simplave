/**
 * OPS_OPTIONAL_AUTO_04: Strict types for preview bundles, batch result summaries,
 * reminder comfort states, and convenience actions.
 */

export type ActionPreviewBundle = {
  actionType: string;
  itemCount: number;
  blockedCount: number;
  canProceed: boolean;
};

export type BatchResultSummary = {
  successCount: number;
  blockedCount: number;
  skippedCount: number;
  failedCount: number;
  approvalRequiredCount: number;
};

export type PartialFailureGroup = {
  reason: string;
  count: number;
  itemIds: string[];
};

export type ReminderConvenienceSummary = {
  pendingCount: number;
  overdueCount: number;
  nextDueLabel: string | null;
};

export type ConvenienceBadge = "ok" | "attention" | "blocked";
