/**
 * OPS_OPTIONAL_UX_01: Strict types for UI attention tiers, quick-path items, compact cards,
 * empty-state guidance, and user preference flags.
 */

export type UiAttentionTier =
  | "urgent"
  | "blocked"
  | "pending_approval"
  | "recommended"
  | "informational"
  | "historical";

export type OperatorQuickPathItem = {
  id: string;
  actionType: string;
  labelKey: string;
  tier: UiAttentionTier;
  clickDepth: number;
  requiresApproval: boolean;
};

export type CompactCardConfig = {
  id: string;
  panelKey: string;
  visible: boolean;
  order: number;
  density: "compact" | "normal" | "expanded";
};

export type EmptyStateGuidance = {
  type: "empty" | "loading" | "error" | "blocked";
  titleKey: string;
  descriptionKey: string;
  suggestedActionKey?: string;
};

export type BlockedStateGuidance = {
  type: "blocked";
  reasonKey: string;
  suggestedActionKey?: string;
};

export type UserPreferenceFlags = {
  compactMode: boolean;
  preferredPanelGrouping?: string;
};
