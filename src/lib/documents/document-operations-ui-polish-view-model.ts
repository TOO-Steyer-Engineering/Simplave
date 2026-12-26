/**
 * OPS_OPTIONAL_UX_01: View model for compact summaries, quick actions,
 * and explanatory empty/error/blocked states.
 * Reuses existing workspace, queue, governance, escalation, predictive, and communication summaries.
 */

import type {
  OperatorQuickPathItem,
  EmptyStateGuidance,
  BlockedStateGuidance,
} from "./document-operations-ui-priority-types";
import type { UiAttentionTier } from "./document-operations-ui-priority-types";
import { computeOperatorAttentionTiers } from "./document-operations-ui-priority";
import type { PriorityAwareItem } from "./document-operations-ui-priority";

export type CompactQueueSummaryViewModel = {
  totalCount: number;
  tierCounts: Record<UiAttentionTier, number>;
  urgentCount: number;
};

export type QuickPathStripViewModel = {
  items: OperatorQuickPathItem[];
  visible: boolean;
};

export type EmptyStateViewModel = {
  guidance: EmptyStateGuidance;
  suggestedAction?: string;
};

export type BlockedStateViewModel = {
  guidance: BlockedStateGuidance;
  suggestedAction?: string;
};

export function mapToCompactQueueSummary(items: PriorityAwareItem[]): CompactQueueSummaryViewModel {
  const tiers = computeOperatorAttentionTiers(items);
  return {
    totalCount: items.length,
    tierCounts: tiers,
    urgentCount: tiers.urgent + tiers.blocked,
  };
}

export function mapToQuickPathStripViewModel(
  items: OperatorQuickPathItem[],
  visible: boolean
): QuickPathStripViewModel {
  return {
    items: items.filter((i) => i.tier !== "historical"),
    visible,
  };
}

export function mapToEmptyStateViewModel(
  type: "empty" | "loading" | "error" | "blocked",
  titleKey: string,
  descriptionKey: string,
  suggestedActionKey?: string
): EmptyStateViewModel {
  return {
    guidance: {
      type,
      titleKey,
      descriptionKey,
      suggestedActionKey,
    },
    suggestedAction: suggestedActionKey,
  };
}
