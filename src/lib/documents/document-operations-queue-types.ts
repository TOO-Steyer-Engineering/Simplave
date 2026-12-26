/**
 * P43b: Strict types for saved views, triage presets, queue items, capacity metrics, and cockpit summaries.
 */

export type SavedViewScope = "user" | "role" | "team" | "global";
export type SavedViewVisibility = "private" | "shared" | "global";

export type OperationSavedView = {
  id: string;
  tenantId: string;
  scope: SavedViewScope;
  name: string;
  code: string | null;
  visibility: SavedViewVisibility;
  filters: Record<string, unknown>;
  sortConfig: Record<string, unknown>;
  pinConfig: Record<string, unknown>;
  isDefault: boolean;
  createdBy: string | null;
  updatedAt: string;
};

export type TriagePresetStatus = "active" | "archived";

export type OperationTriagePreset = {
  id: string;
  tenantId: string;
  name: string;
  presetType: string;
  filters: Record<string, unknown>;
  sortConfig: Record<string, unknown>;
  status: TriagePresetStatus;
  systemPreset: boolean;
};

export type QueueItem = {
  id: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  severity: string;
  slaState: string;
  hasOpenEscalation: boolean;
  hasPendingApproval: boolean;
  ownershipState: string;
  createdAt: string;
};

export type CapacityMetrics = {
  openCount: number;
  breachedCount: number;
  escalatedCount: number;
  approvalBacklog: number;
  urgencyScore: number;
};

export type CapacitySnapshot = {
  scope: "user" | "role" | "team";
  referenceId: string;
  snapshotDate: string;
  metrics: CapacityMetrics;
  generatedAt: string;
};

export type AttentionBucket = "breached" | "approval_blocked" | "escalated" | "unassigned" | "normal";
