/**
 * P43m: View models for workspace/archive cards, executive archive slices, restore banners, and queue/reporting summaries.
 */

import type { OperationLifecycleRecord, OperationRetentionPolicy } from "./document-operations-lifecycle-types";
import { computeLifecycleBadge } from "./document-operations-lifecycle-engine";

export type LifecycleCardViewModel = {
  id: string;
  entityRef: string;
  entityType: string;
  lifecycleState: string;
  badge: string;
  retentionPolicyCode: string | null;
  archivedAt: string | null;
  restoreUntil: string | null;
  canRestore: boolean;
};

export type ArchiveSliceViewModel = {
  state: string;
  count: number;
  label: string;
};

export type RestoreBannerViewModel = {
  recordId: string;
  entityRef: string;
  restoreUntil: string | null;
  canRestore: boolean;
};

export type ArchiveListRowViewModel = {
  id: string;
  recordId: string;
  entityRef: string;
  entityType: string;
  lifecycleState: string;
  archivedAt: string | null;
  restoreUntil: string | null;
};

export function mapLifecycleRecordToCard(
  record: OperationLifecycleRecord,
  policy: OperationRetentionPolicy | null,
  canRestore: boolean
): LifecycleCardViewModel {
  const entityRef = record.documentId ?? record.operationId ?? record.caseGroupId ?? "";
  const entityType = record.documentId ? "document" : record.operationId ? "operation" : "case_group";
  return {
    id: record.id,
    entityRef,
    entityType,
    lifecycleState: record.lifecycleState,
    badge: computeLifecycleBadge(record),
    retentionPolicyCode: policy?.code ?? null,
    archivedAt: record.archivedAt,
    restoreUntil: record.restoreUntil,
    canRestore,
  };
}

export function mapToArchiveSlice(state: string, count: number): ArchiveSliceViewModel {
  return { state, count, label: state };
}

export function mapToRestoreBanner(record: OperationLifecycleRecord, canRestore: boolean): RestoreBannerViewModel {
  const entityRef = record.documentId ?? record.operationId ?? record.caseGroupId ?? "";
  return {
    recordId: record.id,
    entityRef,
    restoreUntil: record.restoreUntil,
    canRestore,
  };
}

export function mapLifecycleRecordToArchiveRow(record: OperationLifecycleRecord): ArchiveListRowViewModel {
  const entityRef = record.documentId ?? record.operationId ?? record.caseGroupId ?? "";
  const entityType = record.documentId ? "document" : record.operationId ? "operation" : "case_group";
  return {
    id: record.id,
    recordId: record.id,
    entityRef,
    entityType,
    lifecycleState: record.lifecycleState,
    archivedAt: record.archivedAt,
    restoreUntil: record.restoreUntil,
  };
}
