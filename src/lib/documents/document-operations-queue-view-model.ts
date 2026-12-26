/**
 * P43b: View models for queue rows, saved-view chips, triage presets, capacity cards, and cockpit rollups.
 */

import type {
  OperationSavedView,
  OperationTriagePreset,
  QueueItem,
  CapacitySnapshot,
} from "./document-operations-queue-types";
import type { AttentionBucket } from "./document-operations-queue-types";
import { computeCapacityPressure } from "./document-operations-capacity";

export type QueueRowViewModel = {
  id: string;
  documentType: string;
  documentId: string;
  severity: string;
  slaState: string;
  hasOpenEscalation: boolean;
  hasPendingApproval: boolean;
  attentionBucket: AttentionBucket;
};

export type SavedViewChipViewModel = {
  id: string;
  name: string;
  isDefault: boolean;
};

export type TriagePresetChipViewModel = {
  id: string;
  name: string;
  presetType: string;
};

export type CapacityCardViewModel = {
  scope: string;
  referenceId: string;
  openCount: number;
  breachedCount: number;
  pressure: "critical" | "high" | "medium" | "low";
};

export function mapQueueItemToRowViewModel(item: QueueItem): QueueRowViewModel {
  const bucket: AttentionBucket =
    item.slaState === "breach" ? "breached" :
    item.hasPendingApproval ? "approval_blocked" :
    item.hasOpenEscalation ? "escalated" :
    item.ownershipState === "unassigned" ? "unassigned" : "normal";
  return {
    id: item.id,
    documentType: item.documentType,
    documentId: item.documentId,
    severity: item.severity,
    slaState: item.slaState,
    hasOpenEscalation: item.hasOpenEscalation,
    hasPendingApproval: item.hasPendingApproval,
    attentionBucket: bucket,
  };
}

export function mapSavedViewToChipViewModel(view: OperationSavedView): SavedViewChipViewModel {
  return { id: view.id, name: view.name, isDefault: view.isDefault };
}

export function mapTriagePresetToChipViewModel(preset: OperationTriagePreset): TriagePresetChipViewModel {
  return { id: preset.id, name: preset.name, presetType: preset.presetType };
}

export function mapCapacitySnapshotToCardViewModel(snapshot: CapacitySnapshot): CapacityCardViewModel {
  const pressure = computeCapacityPressure(snapshot.metrics);
  return {
    scope: snapshot.scope,
    referenceId: snapshot.referenceId,
    openCount: snapshot.metrics.openCount,
    breachedCount: snapshot.metrics.breachedCount,
    pressure,
  };
}
