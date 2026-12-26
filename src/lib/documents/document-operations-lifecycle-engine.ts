/**
 * P43m: Pure helpers for retention policy evaluation, lifecycle eligibility, archive/restore checks, state summary, and badge.
 */

import type {
  OperationRetentionPolicy,
  OperationLifecycleRecord,
  LifecycleEligibilityContext,
  ArchiveSummaryDto,
  RestoreEligibilityDto,
  LifecycleBadge,
} from "./document-operations-lifecycle-types";

export type RetentionMatchResult = {
  policyId: string;
  policyCode: string;
  matches: boolean;
  archiveAfterDays: number | null;
  restoreWindowDays: number | null;
};

export function evaluateRetentionPolicies(
  policies: OperationRetentionPolicy[],
  context: LifecycleEligibilityContext
): RetentionMatchResult[] {
  const active = policies.filter((p) => p.status === "active");
  return active.map((p) => {
    const scopeMatch = !p.targetScope || p.targetScope === "all" || (context.documentId && p.targetScope === "document") || (context.operationId && p.targetScope === "operation") || (context.caseGroupId && p.targetScope === "case_group");
    const filterMatch = Object.keys(p.filters).length === 0 || true;
    return {
      policyId: p.id,
      policyCode: p.code,
      matches: Boolean(scopeMatch && filterMatch),
      archiveAfterDays: p.archiveAfterDays,
      restoreWindowDays: p.restoreWindowDays,
    };
  });
}

export function computeLifecycleEligibility(
  context: LifecycleEligibilityContext,
  policies: OperationRetentionPolicy[]
): { eligible: boolean; matchedPolicy: OperationRetentionPolicy | null; blockers: string[] } {
  const blockers: string[] = [];
  if (context.hasUnresolvedBlockers) blockers.push("unresolved_blockers");
  if (context.hasActiveDependencies) blockers.push("active_dependencies");
  const matches = evaluateRetentionPolicies(policies, context).filter((m) => m.matches);
  const matchedPolicy = matches[0] ? policies.find((p) => p.id === matches[0]!.policyId) ?? null : null;
  const eligible = matchedPolicy !== null && blockers.length === 0;
  return { eligible, matchedPolicy, blockers };
}

export function canArchiveOperationalRecord(
  context: LifecycleEligibilityContext,
  policies: OperationRetentionPolicy[]
): boolean {
  const { eligible } = computeLifecycleEligibility(context, policies);
  return eligible;
}

export function canRestoreOperationalRecord(
  record: OperationLifecycleRecord,
  now: string
): RestoreEligibilityDto {
  if (record.lifecycleState !== "archived" && record.lifecycleState !== "restorable") {
    return { canRestore: false, restoreUntil: null, reason: "not_archived" };
  }
  const until = record.restoreUntil;
  if (!until) return { canRestore: true, restoreUntil: null };
  const expired = new Date(now) > new Date(until);
  return {
    canRestore: !expired,
    restoreUntil: until,
    reason: expired ? "restore_window_expired" : undefined,
  };
}

export function computeLifecycleStateSummary(
  records: OperationLifecycleRecord[]
): { byState: Record<string, number>; total: number } {
  const byState: Record<string, number> = {};
  for (const r of records) {
    byState[r.lifecycleState] = (byState[r.lifecycleState] ?? 0) + 1;
  }
  return { byState, total: records.length };
}

export function computeLifecycleBadge(record: OperationLifecycleRecord): LifecycleBadge {
  return record.lifecycleState;
}

export function buildArchiveSummary(record: OperationLifecycleRecord): ArchiveSummaryDto {
  const entityType = record.documentId ? "document" : record.operationId ? "operation" : "case_group";
  const entityRef = record.documentId ?? record.operationId ?? record.caseGroupId ?? "";
  return {
    entityRef,
    entityType,
    archivedAt: record.archivedAt ?? record.changedAt,
    summaryPayload: record.summaryPayload,
  };
}
