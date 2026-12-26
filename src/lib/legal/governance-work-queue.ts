/**
 * P2.12: Queue Paging, Advanced Filtering & Saved Views
 * Spec: p2_12_queue_paging_advanced_filtering_saved_views
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SlaRecord, SlaStatus } from "./sla-model";
import { computeTargetDates, getSlaForResolutions, isApproachingDue, isOverdue } from "./sla-model";
import type { CaseType, ResolutionRecord, ResolutionStatus } from "./resolution-workflow";
import { getResolutionsForTenant } from "./resolution-workflow";
import { isEligibleForAutoClosure } from "./auto-closure-policy";
import type { AssignmentAutomationLevel } from "./assignment-automation-types";

/** Zeitfenster für „kürzlich abgeschlossen“ (Capacity / Reporting) */
export const RECENTLY_RESOLVED_WINDOW_DAYS = 7;

export type GovernanceReportingMetrics = {
  openCount: number;
  approachingDueCount: number;
  overdueCount: number;
  governanceEscalatedCount: number;
  autoClosureEligibleCount: number;
  recentlyResolvedCount: number;
  openReviewCount: number;
};

export type CapacityVisibilityMetrics = {
  totalActiveCases: number;
  criticalCases: number;
  overdueCases: number;
  dueSoonCases: number;
  autoClosureEligibleCases: number;
  resolvedRecently: number;
};

export type QueuePriorityBand = "critical" | "high" | "medium" | "normal";

export type LegalWorkQueueItem = {
  resolutionId: string;
  caseType: CaseType;
  caseId: string;
  resolutionStatus: ResolutionStatus;
  updatedAt: string;
  queuePriorityScore: number;
  queuePriorityBand: QueuePriorityBand;
  slaStatus: SlaStatus;
  targetResolutionAt: string | null;
  overdueSince: string | null;
  governanceEscalatedAt: string | null;
  autoClosureEligible: boolean;
  slaIsVirtual: boolean;
  reviewStatus: "open" | "reviewed" | "confirmed" | "escalated" | null;
  exceptionState: "none" | "exception_granted" | "rejected" | "open";
  assigneeUserId: string | null;
  assigneeName: string | null;
  assigneeTeamKey: string | null;
  assignedBy: string | null;
  assignedAt: string | null;
  assignmentNote: string | null;
  ownershipState: "unassigned" | "assigned_to_me" | "assigned_to_others";
};

export type LegalWorkQueueFilter = {
  caseTypes?: CaseType[];
  resolutionStatuses?: ResolutionStatus[];
  slaStatuses?: SlaStatus[];
  reviewStatuses?: Array<"open" | "reviewed" | "confirmed" | "escalated">;
  exceptionStates?: Array<"none" | "exception_granted" | "rejected" | "open">;
  dueBucket?: "any" | "overdue" | "due_soon" | "on_track";
  governanceState?: "any" | "escalated" | "not_escalated";
  autoClosureState?: "any" | "eligible" | "not_eligible";
  governanceEscalatedOnly?: boolean;
  autoClosureEligibleOnly?: boolean;
  caseIdContains?: string;
  assignedToMe?: boolean;
  unassignedOnly?: boolean;
  assignedUserId?: string;
  ownershipStates?: Array<"unassigned" | "assigned_to_me" | "assigned_to_others">;
  teamKeys?: string[];
};

export type LegalWorkQueueSort = "priority_desc" | "due_date_asc" | "updated_desc";

export type LegalWorkQueuePage = {
  page: number;
  pageSize: number;
  totalCount: number;
  pageCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

export type LegalWorkQueuePagedResult = {
  items: LegalWorkQueueItem[];
  pageInfo: LegalWorkQueuePage;
};

export type LegalQueueSavedViewVisibility = "personal" | "tenant";
export type LegalQueueSavedViewConfig = {
  name: string;
  visibility: LegalQueueSavedViewVisibility;
  filter: LegalWorkQueueFilter;
  sort: LegalWorkQueueSort;
  pageSize: number;
  columnOrder: string[];
  hiddenColumns: string[];
};
export type LegalQueueSavedView = {
  id: string;
  tenantId: string;
  createdBy: string;
  name: string;
  visibility: LegalQueueSavedViewVisibility;
  config: Omit<LegalQueueSavedViewConfig, "name" | "visibility">;
  createdAt: string;
  updatedAt: string;
};

export type OwnershipWorkloadMetrics = {
  unassignedBacklogCount: number;
  assignedToMeCount: number;
  assignedToOthersCount: number;
  criticalUnassignedCount: number;
  workloadByAssignee: Array<{ assigneeUserId: string; assigneeName: string; activeCount: number }>;
};

type QueueAssignmentRecord = {
  resolutionId: string;
  assigneeUserId: string | null;
  assigneeName: string | null;
  assigneeTeamKey: string | null;
  assignedBy: string | null;
  assignedAt: string | null;
  assignmentNote: string | null;
};

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

/** Virtuelle SLA-Ableitung, wenn noch keine Zeile in legal_compliance_sla existiert */
export function deriveVirtualSlaStatus(
  resolutionCreatedAt: string,
  now: Date
): { slaStatus: SlaStatus; targetResolutionAt: string } {
  const { targetResolutionAt } = computeTargetDates(new Date(resolutionCreatedAt));
  const target = targetResolutionAt;
  if (isOverdue(target, now)) return { slaStatus: "overdue", targetResolutionAt: target.toISOString() };
  if (isApproachingDue(target, now)) {
    return { slaStatus: "approaching_due", targetResolutionAt: target.toISOString() };
  }
  return { slaStatus: "on_track", targetResolutionAt: target.toISOString() };
}

function resolveSlaForResolution(
  resolution: ResolutionRecord,
  slaMap: Map<string, SlaRecord>,
  now: Date
): { record: SlaRecord; virtual: boolean } {
  const existing = slaMap.get(resolution.id);
  if (existing) {
    return { record: existing, virtual: false };
  }
  const v = deriveVirtualSlaStatus(resolution.createdAt, now);
  const synthetic: SlaRecord = {
    id: "",
    resolutionId: resolution.id,
    tenantId: resolution.tenantId,
    targetReviewAt: null,
    targetResolutionAt: v.targetResolutionAt,
    overdueSince: v.slaStatus === "overdue" ? now.toISOString() : null,
    slaStatus: v.slaStatus,
    governanceEscalatedAt: null,
    governanceEscalationLevel: 0,
    eligibleForAutoClosure: false,
    autoClosedAt: null,
    autoClosureReason: null,
    autoClosureDisabledAt: null,
    createdAt: resolution.createdAt,
    updatedAt: resolution.updatedAt,
  };
  return { record: synthetic, virtual: true };
}

/**
 * Priorität: overdue vor approaching due; governance_escalated vor normal;
 * offene/in_review vor closure-reifen Status (confirmed/exception_granted).
 */
export function computeQueuePriorityScore(input: {
  slaStatus: SlaStatus;
  resolutionStatus: ResolutionStatus;
  governanceEscalatedAt: string | null;
}): { score: number; band: QueuePriorityBand } {
  let score = 0;
  const escalated = input.governanceEscalatedAt !== null || input.slaStatus === "governance_escalated";

  if (escalated) score += 10_000;
  if (input.slaStatus === "overdue") score += 5_000;
  else if (input.slaStatus === "approaching_due") score += 2_000;
  else if (input.slaStatus === "on_track") score += 100;

  const openCritical =
    input.resolutionStatus === "open" ||
    input.resolutionStatus === "in_review" ||
    input.resolutionStatus === "rejected";
  if (openCritical) score += 500;

  const closurePhase =
    input.resolutionStatus === "confirmed" || input.resolutionStatus === "exception_granted";
  if (closurePhase) score += 50;

  let band: QueuePriorityBand = "normal";
  if (escalated || input.slaStatus === "overdue") band = "critical";
  else if (input.slaStatus === "approaching_due") band = "high";
  else if (openCritical) band = "medium";

  return { score, band };
}

function autoClosureEligibleForReporting(
  resolution: ResolutionRecord,
  sla: SlaRecord
): boolean {
  const metaComplete =
    resolution.resolutionStatus === "confirmed" ||
    (resolution.resolutionStatus === "exception_granted" && Boolean(resolution.closureReason));
  return isEligibleForAutoClosure(
    resolution.resolutionStatus,
    sla,
    metaComplete
  );
}

function dueBucketForItem(
  slaStatus: SlaStatus,
  targetResolutionAt: string | null,
  now: Date
): "overdue" | "due_soon" | "on_track" {
  if (slaStatus === "overdue" || slaStatus === "governance_escalated") return "overdue";
  const t = targetResolutionAt ? new Date(targetResolutionAt) : null;
  if (isApproachingDue(t, now)) return "due_soon";
  return "on_track";
}

export function applyLegalWorkQueueFilter(
  items: LegalWorkQueueItem[],
  filter: LegalWorkQueueFilter,
  now: Date
): LegalWorkQueueItem[] {
  return items.filter((row) => {
    if (filter.caseTypes?.length && !filter.caseTypes.includes(row.caseType)) return false;
    if (
      filter.resolutionStatuses?.length &&
      !filter.resolutionStatuses.includes(row.resolutionStatus)
    )
      return false;
    if (filter.slaStatuses?.length && !filter.slaStatuses.includes(row.slaStatus)) return false;
    if (filter.reviewStatuses?.length) {
      if (!row.reviewStatus || !filter.reviewStatuses.includes(row.reviewStatus)) return false;
    }
    if (filter.exceptionStates?.length && !filter.exceptionStates.includes(row.exceptionState)) return false;
    if (filter.governanceEscalatedOnly && !row.governanceEscalatedAt && row.slaStatus !== "governance_escalated")
      return false;
    if (filter.autoClosureEligibleOnly && !row.autoClosureEligible) return false;
    if (filter.governanceState === "escalated" && !row.governanceEscalatedAt && row.slaStatus !== "governance_escalated")
      return false;
    if (filter.governanceState === "not_escalated" && (row.governanceEscalatedAt || row.slaStatus === "governance_escalated"))
      return false;
    if (filter.autoClosureState === "eligible" && !row.autoClosureEligible) return false;
    if (filter.autoClosureState === "not_eligible" && row.autoClosureEligible) return false;
    if (filter.assignedToMe && row.ownershipState !== "assigned_to_me") return false;
    if (filter.unassignedOnly && row.ownershipState !== "unassigned") return false;
    if (filter.assignedUserId && row.assigneeUserId !== filter.assignedUserId) return false;
    if (filter.ownershipStates?.length && !filter.ownershipStates.includes(row.ownershipState)) return false;
    if (filter.teamKeys?.length && (!row.assigneeTeamKey || !filter.teamKeys.includes(row.assigneeTeamKey)))
      return false;
    if (filter.caseIdContains && !row.caseId.toLowerCase().includes(filter.caseIdContains.toLowerCase()))
      return false;
    if (filter.dueBucket && filter.dueBucket !== "any") {
      const b = dueBucketForItem(row.slaStatus, row.targetResolutionAt, now);
      if (filter.dueBucket === "overdue" && b !== "overdue") return false;
      if (filter.dueBucket === "due_soon" && b !== "due_soon") return false;
      if (filter.dueBucket === "on_track" && b !== "on_track") return false;
    }
    return true;
  });
}

export function sortLegalWorkQueue(
  items: LegalWorkQueueItem[],
  sort: LegalWorkQueueSort
): LegalWorkQueueItem[] {
  const copy = [...items];
  if (sort === "priority_desc") {
    copy.sort((a, b) => {
      if (b.queuePriorityScore !== a.queuePriorityScore) return b.queuePriorityScore - a.queuePriorityScore;
      const bu = new Date(b.updatedAt).getTime();
      const au = new Date(a.updatedAt).getTime();
      if (bu !== au) return bu - au;
      return a.resolutionId.localeCompare(b.resolutionId);
    });
  } else if (sort === "due_date_asc") {
    copy.sort((a, b) => {
      const ta = a.targetResolutionAt ? new Date(a.targetResolutionAt).getTime() : Number.POSITIVE_INFINITY;
      const tb = b.targetResolutionAt ? new Date(b.targetResolutionAt).getTime() : Number.POSITIVE_INFINITY;
      if (ta !== tb) return ta - tb;
      const bu = new Date(b.updatedAt).getTime();
      const au = new Date(a.updatedAt).getTime();
      if (bu !== au) return bu - au;
      return a.resolutionId.localeCompare(b.resolutionId);
    });
  } else {
    copy.sort((a, b) => {
      const bu = new Date(b.updatedAt).getTime();
      const au = new Date(a.updatedAt).getTime();
      if (bu !== au) return bu - au;
      return a.resolutionId.localeCompare(b.resolutionId);
    });
  }
  return copy;
}

/** Governance-Kernmetriken + Capacity — tenant-sicher */
export async function fetchGovernanceReportingAndCapacity(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ reporting: GovernanceReportingMetrics; capacity: CapacityVisibilityMetrics }> {
  const now = new Date();
  const sinceResolved = daysAgoIso(RECENTLY_RESOLVED_WINDOW_DAYS);

  const [activeResolutions, closedRecentResult, openReviewsResult] = await Promise.all([
    getResolutionsForTenant(supabase, tenantId, { limit: 2000, excludeClosed: true }),
    supabase
      .schema("legal")
      .from("legal_compliance_resolutions")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("resolution_status", "closed")
      .gte("closed_at", sinceResolved),
    supabase
      .schema("legal")
      .from("legal_snapshot_reviews")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .neq("review_status", "confirmed"),
  ]);

  const nonClosed = activeResolutions.filter((r) => r.resolutionStatus !== "closed");
  const ids = nonClosed.map((r) => r.id);
  const slaMap = await getSlaForResolutions(supabase, tenantId, ids);

  let approachingDueCount = 0;
  let overdueCount = 0;
  let governanceEscalatedCount = 0;
  let autoClosureEligibleCount = 0;
  let dueSoonCases = 0;

  for (const r of nonClosed) {
    const { record: sla } = resolveSlaForResolution(r, slaMap, now);
    const escalated =
      Boolean(sla.governanceEscalatedAt) || sla.slaStatus === "governance_escalated";

    if (escalated) {
      governanceEscalatedCount++;
    } else if (sla.slaStatus === "overdue") {
      overdueCount++;
    } else if (sla.slaStatus === "approaching_due") {
      approachingDueCount++;
      dueSoonCases++;
    }

    if (autoClosureEligibleForReporting(r, sla)) autoClosureEligibleCount++;
  }

  const openCount = nonClosed.length;
  const resolvedRecently = closedRecentResult.count ?? 0;
  const openReviewCount = openReviewsResult.count ?? 0;

  const criticalCases = governanceEscalatedCount + overdueCount;

  const reporting: GovernanceReportingMetrics = {
    openCount,
    approachingDueCount,
    overdueCount,
    governanceEscalatedCount,
    autoClosureEligibleCount,
    recentlyResolvedCount: resolvedRecently,
    openReviewCount,
  };

  const capacity: CapacityVisibilityMetrics = {
    totalActiveCases: nonClosed.length,
    criticalCases,
    overdueCases: overdueCount + governanceEscalatedCount,
    dueSoonCases,
    autoClosureEligibleCases: autoClosureEligibleCount,
    resolvedRecently,
  };

  return { reporting, capacity };
}

export async function fetchOwnershipWorkloadMetrics(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<OwnershipWorkloadMetrics> {
  const now = new Date();
  const resolutions = await getResolutionsForTenant(supabase, tenantId, { limit: 5000, excludeClosed: true });
  const nonClosed = resolutions.filter((r) => r.resolutionStatus !== "closed");
  const assignmentMap = await fetchAssignmentMap(
    supabase,
    tenantId,
    nonClosed.map((r) => r.id)
  );
  const slaMap = await getSlaForResolutions(
    supabase,
    tenantId,
    nonClosed.map((r) => r.id)
  );

  let unassignedBacklogCount = 0;
  let assignedToMeCount = 0;
  let assignedToOthersCount = 0;
  let criticalUnassignedCount = 0;
  const byAssignee = new Map<string, { assigneeName: string; activeCount: number }>();

  for (const r of nonClosed) {
    const asg = assignmentMap.get(r.id);
    const ownership = getOwnershipState(asg?.assigneeUserId ?? null, userId);
    if (ownership === "unassigned") unassignedBacklogCount++;
    if (ownership === "assigned_to_me") assignedToMeCount++;
    if (ownership === "assigned_to_others") assignedToOthersCount++;
    const { record: sla } = resolveSlaForResolution(r, slaMap, now);
    const critical = sla.slaStatus === "overdue" || sla.slaStatus === "governance_escalated" || Boolean(sla.governanceEscalatedAt);
    if (ownership === "unassigned" && critical) criticalUnassignedCount++;
    if (asg?.assigneeUserId) {
      const prev = byAssignee.get(asg.assigneeUserId);
      if (prev) prev.activeCount += 1;
      else byAssignee.set(asg.assigneeUserId, { assigneeName: asg.assigneeName ?? asg.assigneeUserId, activeCount: 1 });
    }
  }

  const workloadByAssignee = [...byAssignee.entries()]
    .map(([assigneeUserId, value]) => ({ assigneeUserId, assigneeName: value.assigneeName, activeCount: value.activeCount }))
    .sort((a, b) => b.activeCount - a.activeCount);

  return {
    unassignedBacklogCount,
    assignedToMeCount,
    assignedToOthersCount,
    criticalUnassignedCount,
    workloadByAssignee,
  };
}

/** P2.14: Berechnet Workload-Balancing, Suggestions und Routing aus Queue-Daten */
export async function fetchWorkloadBalancingAndSuggestions(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<{
  workloadBalancing: import("./workload-balancing-suggestions").WorkloadBalancingMetrics;
  routingVisibility: import("./workload-balancing-suggestions").RoutingVisibilityMetrics;
  suggestionsByResolution: Record<string, import("./workload-balancing-suggestions").AssignmentSuggestion[]>;
  routingHintsByResolution: Record<string, import("./workload-balancing-suggestions").EscalationRoutingHint>;
}> {
  const [queueItems, ownership, assignableUsers] = await Promise.all([
    resolveLegalWorkQueue(supabase, tenantId, userId, {}, "priority_desc", 2000),
    fetchOwnershipWorkloadMetrics(supabase, tenantId, userId),
    listLegalQueueAssignableUsers(supabase, tenantId),
  ]);

  const {
    computeWorkloadBalancingMetrics,
    computeAssignmentSuggestions,
    computeEscalationRoutingHint,
    computeRoutingVisibilityMetrics,
  } = await import("./workload-balancing-suggestions");

  const workloadBalancing = computeWorkloadBalancingMetrics(
    queueItems,
    ownership.workloadByAssignee,
    queueItems.length
  );

  const teamKeysInUse = [...new Set(queueItems.map((i) => i.assigneeTeamKey).filter((t): t is string => Boolean(t)))];

  const suggestionsByResolution: Record<string, import("./workload-balancing-suggestions").AssignmentSuggestion[]> = {};
  const routingHintsByResolution: Record<string, import("./workload-balancing-suggestions").EscalationRoutingHint> = {};

  for (const item of queueItems) {
    if (!item.assigneeUserId) {
      const suggestions = computeAssignmentSuggestions(
        item.resolutionId,
        item,
        assignableUsers,
        workloadBalancing,
        teamKeysInUse
      );
      suggestionsByResolution[item.resolutionId] = suggestions;
      const hint = computeEscalationRoutingHint(item, suggestions, item.assigneeTeamKey ?? null);
      if (hint) routingHintsByResolution[item.resolutionId] = hint;
    }
  }

  const routingVisibility = computeRoutingVisibilityMetrics(
    queueItems,
    new Map(Object.entries(suggestionsByResolution)),
    workloadBalancing
  );

  return {
    workloadBalancing,
    routingVisibility,
    suggestionsByResolution,
    routingHintsByResolution,
  };
}

/** Für Server Components: Reporting + Queue in einem Aufruf */
export async function loadGovernanceOperationsDashboard(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<{
  reporting: GovernanceReportingMetrics;
  capacity: CapacityVisibilityMetrics;
  ownership: OwnershipWorkloadMetrics;
  workloadBalancing: import("./workload-balancing-suggestions").WorkloadBalancingMetrics;
  routingVisibility: import("./workload-balancing-suggestions").RoutingVisibilityMetrics;
  queue: LegalWorkQueuePagedResult;
  savedViews: LegalQueueSavedView[];
  assignableUsers: AssignableUser[];
  suggestionsByResolution: Record<string, import("./workload-balancing-suggestions").AssignmentSuggestion[]>;
  routingHintsByResolution: Record<string, import("./workload-balancing-suggestions").EscalationRoutingHint>;
  assignmentAutomationPolicy: import("./assignment-automation-types").EffectiveAssignmentAutomationPolicy;
  routingPresets: import("./assignment-automation-types").RoutingPreset[];
  triagePlaybooks: import("./assignment-automation-types").TriagePlaybook[];
  automationVisibility: import("./assignment-automation-types").AutomationVisibilityMetrics;
}> {
  const [pack, ownership, queue, savedViews, assignableUsers, p14, p15Policy, p15Presets, p15Playbooks, p15Metrics] = await Promise.all([
    fetchGovernanceReportingAndCapacity(supabase, tenantId),
    fetchOwnershipWorkloadMetrics(supabase, tenantId, userId),
    resolveLegalWorkQueuePaged(supabase, tenantId, userId, {}, "priority_desc", 1, 25),
    listLegalQueueSavedViews(supabase, tenantId, userId),
    listLegalQueueAssignableUsers(supabase, tenantId),
    fetchWorkloadBalancingAndSuggestions(supabase, tenantId, userId),
    import("./assignment-automation-resolution").then((m) => m.getEffectiveAssignmentAutomationPolicy(supabase, tenantId)),
    import("./assignment-automation-resolution").then((m) => m.listRoutingPresets(supabase, tenantId, userId)),
    import("./assignment-automation-resolution").then((m) => m.listTriagePlaybooks(supabase, tenantId, userId)),
    fetchAutomationVisibilityMetrics(supabase, tenantId),
  ]);
  return {
    ...pack,
    ownership,
    queue,
    savedViews,
    assignableUsers,
    workloadBalancing: p14.workloadBalancing,
    routingVisibility: p14.routingVisibility,
    suggestionsByResolution: p14.suggestionsByResolution,
    routingHintsByResolution: p14.routingHintsByResolution,
    assignmentAutomationPolicy: p15Policy,
    routingPresets: p15Presets,
    triagePlaybooks: p15Playbooks,
    automationVisibility: p15Metrics,
  };
}

export async function resolveLegalWorkQueue(
  supabase: SupabaseClient,
  tenantId: string,
  currentUserId: string,
  filter: LegalWorkQueueFilter,
  sort: LegalWorkQueueSort,
  limit = 200
): Promise<LegalWorkQueueItem[]> {
  const paged = await resolveLegalWorkQueuePaged(supabase, tenantId, currentUserId, filter, sort, 1, limit);
  return paged.items;
}

async function fetchReviewMap(
  supabase: SupabaseClient,
  tenantId: string,
  snapshotReviewIds: string[]
): Promise<Map<string, "open" | "reviewed" | "confirmed" | "escalated">> {
  if (snapshotReviewIds.length === 0) return new Map();
  const { data } = await supabase
    .schema("legal")
    .from("legal_snapshot_reviews")
    .select("id, review_status")
    .eq("tenant_id", tenantId)
    .in("id", snapshotReviewIds);
  const map = new Map<string, "open" | "reviewed" | "confirmed" | "escalated">();
  for (const row of data ?? []) {
    const st = row.review_status as "open" | "reviewed" | "confirmed" | "escalated";
    if (st === "open" || st === "reviewed" || st === "confirmed" || st === "escalated") {
      map.set(row.id as string, st);
    }
  }
  return map;
}

async function fetchAssignmentMap(
  supabase: SupabaseClient,
  tenantId: string,
  resolutionIds: string[]
): Promise<Map<string, QueueAssignmentRecord>> {
  if (resolutionIds.length === 0) return new Map();
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_queue_assignments")
    .select("resolution_id, assignee_user_id, team_key, assigned_by, assigned_at, assignment_note")
    .eq("tenant_id", tenantId)
    .in("resolution_id", resolutionIds);
  if (error || !data) return new Map();

  const userIds = [...new Set(data.map((r) => r.assignee_user_id).filter((x): x is string => Boolean(x)))];
  const profileMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, email")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      const label = `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || (p.email as string | null) || (p.id as string);
      profileMap.set(p.id as string, label);
    }
  }

  const map = new Map<string, QueueAssignmentRecord>();
  for (const row of data) {
    const assigneeUserId = (row.assignee_user_id as string | null) ?? null;
    map.set(row.resolution_id as string, {
      resolutionId: row.resolution_id as string,
      assigneeUserId,
      assigneeName: assigneeUserId ? profileMap.get(assigneeUserId) ?? assigneeUserId : null,
      assigneeTeamKey: (row.team_key as string | null) ?? null,
      assignedBy: (row.assigned_by as string | null) ?? null,
      assignedAt: (row.assigned_at as string | null) ?? null,
      assignmentNote: (row.assignment_note as string | null) ?? null,
    });
  }
  return map;
}

function getOwnershipState(assigneeUserId: string | null, currentUserId: string): LegalWorkQueueItem["ownershipState"] {
  if (!assigneeUserId) return "unassigned";
  if (assigneeUserId === currentUserId) return "assigned_to_me";
  return "assigned_to_others";
}

function getExceptionState(resolutionStatus: ResolutionStatus): "none" | "exception_granted" | "rejected" | "open" {
  if (resolutionStatus === "exception_granted") return "exception_granted";
  if (resolutionStatus === "rejected") return "rejected";
  if (resolutionStatus === "open" || resolutionStatus === "in_review") return "open";
  return "none";
}

export async function resolveLegalWorkQueuePaged(
  supabase: SupabaseClient,
  tenantId: string,
  currentUserId: string,
  filter: LegalWorkQueueFilter,
  sort: LegalWorkQueueSort,
  page: number,
  pageSize: number
): Promise<LegalWorkQueuePagedResult> {
  const now = new Date();
  const safePage = Math.max(1, page);
  const safePageSize = Math.max(5, Math.min(pageSize, 100));
  const resolutions = await getResolutionsForTenant(supabase, tenantId, { limit: 5000, excludeClosed: true });
  const nonClosed = resolutions.filter((r) => r.resolutionStatus !== "closed");
  const reviewIds = nonClosed
    .filter((r) => r.caseType === "snapshot_review")
    .map((r) => r.caseId);
  const reviewMap = await fetchReviewMap(supabase, tenantId, reviewIds);
  const assignmentMap = await fetchAssignmentMap(
    supabase,
    tenantId,
    nonClosed.map((r) => r.id)
  );
  const slaMap = await getSlaForResolutions(
    supabase,
    tenantId,
    nonClosed.map((r) => r.id)
  );

  const items: LegalWorkQueueItem[] = [];
  for (const r of nonClosed) {
    const { record: sla, virtual } = resolveSlaForResolution(r, slaMap, now);
    const assignment = assignmentMap.get(r.id);
    const ownershipState = getOwnershipState(assignment?.assigneeUserId ?? null, currentUserId);
    const effectiveSlaStatus: SlaStatus =
      sla.governanceEscalatedAt && sla.slaStatus !== "governance_escalated"
        ? "governance_escalated"
        : sla.slaStatus;
    const { score, band } = computeQueuePriorityScore({
      slaStatus: effectiveSlaStatus,
      resolutionStatus: r.resolutionStatus,
      governanceEscalatedAt: sla.governanceEscalatedAt,
    });
    items.push({
      resolutionId: r.id,
      caseType: r.caseType,
      caseId: r.caseId,
      resolutionStatus: r.resolutionStatus,
      updatedAt: r.updatedAt,
      queuePriorityScore: score,
      queuePriorityBand: band,
      slaStatus: effectiveSlaStatus,
      targetResolutionAt: sla.targetResolutionAt,
      overdueSince: sla.overdueSince,
      governanceEscalatedAt: sla.governanceEscalatedAt,
      autoClosureEligible: autoClosureEligibleForReporting(r, sla),
      slaIsVirtual: virtual,
      reviewStatus: r.caseType === "snapshot_review" ? reviewMap.get(r.caseId) ?? null : null,
      exceptionState: getExceptionState(r.resolutionStatus),
      assigneeUserId: assignment?.assigneeUserId ?? null,
      assigneeName: assignment?.assigneeName ?? null,
      assigneeTeamKey: assignment?.assigneeTeamKey ?? null,
      assignedBy: assignment?.assignedBy ?? null,
      assignedAt: assignment?.assignedAt ?? null,
      assignmentNote: assignment?.assignmentNote ?? null,
      ownershipState,
    });
  }

  const filtered = applyLegalWorkQueueFilter(items, filter, now);
  const sorted = sortLegalWorkQueue(filtered, sort);
  const totalCount = sorted.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / safePageSize));
  const normalizedPage = Math.min(safePage, pageCount);
  const start = (normalizedPage - 1) * safePageSize;
  const end = start + safePageSize;
  const pageItems = sorted.slice(start, end);
  return {
    items: pageItems,
    pageInfo: {
      page: normalizedPage,
      pageSize: safePageSize,
      totalCount,
      pageCount,
      hasPreviousPage: normalizedPage > 1,
      hasNextPage: normalizedPage < pageCount,
    },
  };
}

function sanitizeFilter(input: LegalWorkQueueFilter): LegalWorkQueueFilter {
  return {
    caseTypes: input.caseTypes ?? [],
    resolutionStatuses: input.resolutionStatuses ?? [],
    reviewStatuses: input.reviewStatuses ?? [],
    exceptionStates: input.exceptionStates ?? [],
    slaStatuses: input.slaStatuses ?? [],
    dueBucket: input.dueBucket ?? "any",
    governanceState: input.governanceState ?? "any",
    autoClosureState: input.autoClosureState ?? "any",
    governanceEscalatedOnly: Boolean(input.governanceEscalatedOnly),
    autoClosureEligibleOnly: Boolean(input.autoClosureEligibleOnly),
    assignedToMe: Boolean(input.assignedToMe),
    unassignedOnly: Boolean(input.unassignedOnly),
    assignedUserId: input.assignedUserId ?? "",
    ownershipStates: input.ownershipStates ?? [],
    teamKeys: input.teamKeys ?? [],
    caseIdContains: (input.caseIdContains ?? "").slice(0, 120),
  };
}

export function sanitizeSavedViewConfig(input: LegalQueueSavedViewConfig): LegalQueueSavedViewConfig {
  return {
    name: input.name.trim().slice(0, 80),
    visibility: input.visibility === "tenant" ? "tenant" : "personal",
    filter: sanitizeFilter(input.filter),
    sort:
      input.sort === "due_date_asc" || input.sort === "updated_desc" || input.sort === "priority_desc"
        ? input.sort
        : "priority_desc",
    pageSize: Math.max(5, Math.min(input.pageSize, 100)),
    columnOrder: input.columnOrder.slice(0, 20),
    hiddenColumns: input.hiddenColumns.slice(0, 20),
  };
}

function mapSavedViewRow(row: Record<string, unknown>): LegalQueueSavedView {
  const cfg = row.config_json as Record<string, unknown>;
  const filterObj = (cfg.filter as LegalWorkQueueFilter) ?? {};
  const sanitized = sanitizeSavedViewConfig({
    name: (row.name as string) ?? "",
    visibility: ((row.visibility as string) === "tenant" ? "tenant" : "personal") as LegalQueueSavedViewVisibility,
    filter: filterObj,
    sort: ((cfg.sort as string) ?? "priority_desc") as LegalWorkQueueSort,
    pageSize: (cfg.pageSize as number) ?? 25,
    columnOrder: (cfg.columnOrder as string[]) ?? [],
    hiddenColumns: (cfg.hiddenColumns as string[]) ?? [],
  });
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdBy: row.created_by as string,
    name: row.name as string,
    visibility: (row.visibility as LegalQueueSavedViewVisibility) ?? "personal",
    config: {
      filter: sanitized.filter,
      sort: sanitized.sort,
      pageSize: sanitized.pageSize,
      columnOrder: sanitized.columnOrder,
      hiddenColumns: sanitized.hiddenColumns,
    },
    createdAt: (row.created_at as string) ?? "",
    updatedAt: (row.updated_at as string) ?? "",
  };
}

export async function listLegalQueueSavedViews(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<LegalQueueSavedView[]> {
  const q = supabase
    .schema("legal")
    .from("legal_queue_saved_views")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });
  const { data, error } = userId
    ? await q.or(`visibility.eq.tenant,created_by.eq.${userId}`)
    : await q.eq("visibility", "tenant");
  if (error || !data) return [];
  return data.map((row) => mapSavedViewRow(row as Record<string, unknown>));
}

export async function createLegalQueueSavedView(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  input: LegalQueueSavedViewConfig
): Promise<LegalQueueSavedView | null> {
  const cfg = sanitizeSavedViewConfig(input);
  if (!cfg.name) return null;
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_queue_saved_views")
    .insert({
      tenant_id: tenantId,
      created_by: userId,
      name: cfg.name,
      visibility: cfg.visibility,
      config_json: {
        filter: cfg.filter,
        sort: cfg.sort,
        pageSize: cfg.pageSize,
        columnOrder: cfg.columnOrder,
        hiddenColumns: cfg.hiddenColumns,
      },
    })
    .select("*")
    .single();
  if (error || !data) return null;
  return mapSavedViewRow(data as Record<string, unknown>);
}

export async function updateLegalQueueSavedView(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  viewId: string,
  input: LegalQueueSavedViewConfig
): Promise<LegalQueueSavedView | null> {
  const cfg = sanitizeSavedViewConfig(input);
  if (!cfg.name) return null;
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_queue_saved_views")
    .update({
      name: cfg.name,
      visibility: cfg.visibility,
      config_json: {
        filter: cfg.filter,
        sort: cfg.sort,
        pageSize: cfg.pageSize,
        columnOrder: cfg.columnOrder,
        hiddenColumns: cfg.hiddenColumns,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", viewId)
    .eq("tenant_id", tenantId)
    .eq("created_by", userId)
    .select("*")
    .single();
  if (error || !data) return null;
  return mapSavedViewRow(data as Record<string, unknown>);
}

export async function deleteLegalQueueSavedView(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  viewId: string
): Promise<boolean> {
  const { error } = await supabase
    .schema("legal")
    .from("legal_queue_saved_views")
    .delete()
    .eq("id", viewId)
    .eq("tenant_id", tenantId)
    .eq("created_by", userId);
  return !error;
}

export type AssignableUser = {
  id: string;
  label: string;
};

export async function listLegalQueueAssignableUsers(
  supabase: SupabaseClient,
  tenantId: string
): Promise<AssignableUser[]> {
  const { data } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, email, tenant_id")
    .eq("tenant_id", tenantId)
    .order("first_name", { ascending: true });
  return (data ?? []).map((p) => {
    const label =
      `${(p.first_name as string | null) ?? ""} ${(p.last_name as string | null) ?? ""}`.trim() ||
      ((p.email as string | null) ?? (p.id as string));
    return { id: p.id as string, label };
  });
}

export type AssignmentMutationInput = {
  tenantId: string;
  resolutionId: string;
  actorUserId: string;
  action: "assign" | "reassign" | "unassign" | "self_assign";
  assigneeUserId: string | null;
  assignmentNote?: string | null;
  teamKey?: string | null;
  sourceHint?: "suggestion" | "routing" | null;
};

export async function updateQueueAssignment(
  supabase: SupabaseClient,
  input: AssignmentMutationInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { isAssignmentTransitionAllowed } = await import("./assignment-ownership-policy");
  const { data: current } = await supabase
    .schema("legal")
    .from("legal_queue_assignments")
    .select("id, assignee_user_id, team_key")
    .eq("tenant_id", input.tenantId)
    .eq("resolution_id", input.resolutionId)
    .maybeSingle();
  const currentAssigneeUserId = (current?.assignee_user_id as string | null) ?? null;
  const allowed = isAssignmentTransitionAllowed({
    action: input.action,
    actorUserId: input.actorUserId,
    currentAssigneeUserId,
    nextAssigneeUserId: input.assigneeUserId,
    hasLegalAdminPermission: true,
  });
  if (!allowed) return { ok: false, error: "assignment_not_allowed" };

  const now = new Date().toISOString();
  const payload = {
    tenant_id: input.tenantId,
    resolution_id: input.resolutionId,
    assignee_user_id: input.assigneeUserId,
    team_key: input.teamKey ?? null,
    assignment_note: input.assignmentNote ?? null,
    assigned_by: input.actorUserId,
    assigned_at: now,
    updated_at: now,
  };

  if (current?.id) {
    const { error } = await supabase
      .schema("legal")
      .from("legal_queue_assignments")
      .update(payload)
      .eq("id", current.id as string)
      .eq("tenant_id", input.tenantId);
    if (error) return { ok: false, error: "update_failed" };
  } else {
    const { error } = await supabase
      .schema("legal")
      .from("legal_queue_assignments")
      .insert(payload);
    if (error) return { ok: false, error: "insert_failed" };
  }

  const eventType = input.sourceHint === "suggestion" ? "suggestion_assign" : input.sourceHint === "routing" ? "routing_assign" : input.action;
  await supabase.schema("legal").from("legal_queue_assignment_events").insert({
    tenant_id: input.tenantId,
    resolution_id: input.resolutionId,
    event_type: eventType,
    from_assignee_user_id: currentAssigneeUserId,
    to_assignee_user_id: input.assigneeUserId,
    from_team_key: (current?.team_key as string | null) ?? null,
    to_team_key: input.teamKey ?? null,
    assignment_note: input.assignmentNote ?? null,
    performed_by: input.actorUserId,
    performed_at: now,
  });

  return { ok: true };
}


/** P2.15: Routing Presets */
export async function createRoutingPreset(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").RoutingPresetConfig }
): Promise<import("./assignment-automation-types").RoutingPreset | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_queue_routing_presets")
    .insert({
      tenant_id: tenantId,
      created_by: userId,
      name: input.name.trim().slice(0, 80),
      visibility: input.visibility,
      config_json: input.config ?? {},
    })
    .select("*")
    .single();
  if (error || !data) return null;
  const { listRoutingPresets } = await import("./assignment-automation-resolution");
  const list = await listRoutingPresets(supabase, tenantId, userId);
  return list.find((p) => p.id === data.id) ?? null;
}

export async function updateRoutingPreset(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  presetId: string,
  input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").RoutingPresetConfig }
): Promise<import("./assignment-automation-types").RoutingPreset | null> {
  const { error } = await supabase
    .schema("legal")
    .from("legal_queue_routing_presets")
    .update({
      name: input.name.trim().slice(0, 80),
      visibility: input.visibility,
      config_json: input.config ?? {},
      updated_at: new Date().toISOString(),
    })
    .eq("id", presetId)
    .eq("tenant_id", tenantId)
    .eq("created_by", userId);
  if (error) return null;
  const { listRoutingPresets } = await import("./assignment-automation-resolution");
  const list = await listRoutingPresets(supabase, tenantId, userId);
  return list.find((p) => p.id === presetId) ?? null;
}

export async function deleteRoutingPreset(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  presetId: string
): Promise<boolean> {
  const { error } = await supabase
    .schema("legal")
    .from("legal_queue_routing_presets")
    .delete()
    .eq("id", presetId)
    .eq("tenant_id", tenantId)
    .eq("created_by", userId);
  return !error;
}

/** P2.15: Triage Playbooks */
export async function createTriagePlaybook(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").TriagePlaybookConfig }
): Promise<import("./assignment-automation-types").TriagePlaybook | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_triage_playbooks")
    .insert({
      tenant_id: tenantId,
      created_by: userId,
      name: input.name.trim().slice(0, 80),
      visibility: input.visibility,
      config_json: input.config ?? {},
    })
    .select("*")
    .single();
  if (error || !data) return null;
  const { listTriagePlaybooks } = await import("./assignment-automation-resolution");
  const list = await listTriagePlaybooks(supabase, tenantId, userId);
  return list.find((p) => p.id === data.id) ?? null;
}

export async function updateTriagePlaybook(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  playbookId: string,
  input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").TriagePlaybookConfig }
): Promise<import("./assignment-automation-types").TriagePlaybook | null> {
  const { error } = await supabase
    .schema("legal")
    .from("legal_triage_playbooks")
    .update({
      name: input.name.trim().slice(0, 80),
      visibility: input.visibility,
      config_json: input.config ?? {},
      updated_at: new Date().toISOString(),
    })
    .eq("id", playbookId)
    .eq("tenant_id", tenantId)
    .eq("created_by", userId);
  if (error) return null;
  const { listTriagePlaybooks } = await import("./assignment-automation-resolution");
  const list = await listTriagePlaybooks(supabase, tenantId, userId);
  return list.find((p) => p.id === playbookId) ?? null;
}

export async function deleteTriagePlaybook(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  playbookId: string
): Promise<boolean> {
  const { error } = await supabase
    .schema("legal")
    .from("legal_triage_playbooks")
    .delete()
    .eq("id", playbookId)
    .eq("tenant_id", tenantId)
    .eq("created_by", userId);
  return !error;
}

/** P2.15: Record automation event for audit */
export async function recordAutomationEvent(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    eventType: "preset_apply" | "playbook_apply";
    presetId?: string | null;
    playbookId?: string | null;
    resolutionId?: string | null;
    assigneeUserId?: string | null;
    performedBy: string;
    payload?: Record<string, unknown> | null;
  }
): Promise<void> {
  await supabase.schema("legal").from("legal_automation_events").insert({
    tenant_id: input.tenantId,
    event_type: input.eventType,
    preset_id: input.presetId ?? null,
    playbook_id: input.playbookId ?? null,
    resolution_id: input.resolutionId ?? null,
    assignee_user_id: input.assigneeUserId ?? null,
    performed_by: input.performedBy,
    payload_json: input.payload ?? null,
  });
}

/** P2.15: Automation visibility metrics */
export async function fetchAutomationVisibilityMetrics(
  supabase: SupabaseClient,
  tenantId: string
): Promise<import("./assignment-automation-types").AutomationVisibilityMetrics> {
  const now = new Date();
  const since = new Date(now);
  since.setDate(since.getDate() - 30);
  const sinceIso = since.toISOString();

  const { data: presetEvents } = await supabase
    .schema("legal")
    .from("legal_automation_events")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("event_type", "preset_apply")
    .gte("performed_at", sinceIso);
  const presetUsageCount = presetEvents?.length ?? 0;

  const { data: playbookEvents } = await supabase
    .schema("legal")
    .from("legal_automation_events")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("event_type", "playbook_apply")
    .gte("performed_at", sinceIso);
  const playbookUsageCount = playbookEvents?.length ?? 0;

  const { data: suggestionAssigns } = await supabase
    .schema("legal")
    .from("legal_queue_assignment_events")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("event_type", "suggestion_assign")
    .gte("performed_at", sinceIso);
  const routedByPresetCount = 0;
  const quickAssignAllowedCases = suggestionAssigns?.length ?? 0;
  const blockedByPolicyCount = 0;

  return {
    presetUsageCount,
    playbookUsageCount,
    quickAssignAllowedCases,
    routedByPresetCount,
    blockedByPolicyCount,
  };
}

// ─── P2.Final: Operational diagnostics (aggregates; legal.admin at action layer) ───

export type LegalOperationalDiagnosticsSnapshot = {
  generatedAt: string;
  health: {
    critical: number;
    warning: number;
    info: number;
    byCheckKey: Record<string, number>;
  };
  queue: {
    openNonClosedTotal: number;
    unassignedBacklogCount: number;
    assignedToMeCount: number;
    criticalUnassignedCount: number;
  };
  reporting: GovernanceReportingMetrics;
  automation: {
    automationLevel: AssignmentAutomationLevel;
    allowQuickAssign: boolean;
    allowPresetRouting: boolean;
    autoAssignDisabled: boolean;
    presetCount: number;
    playbookCount: number;
    savedViewCount: number;
    presetUsage30d: number;
    playbookUsage30d: number;
    quickAssignAllowedCases30d: number;
    blockedByPolicyCount: number;
  };
  activationAudit7d: Array<{ eventType: string; count: number }>;
  /** Explainers for support — messages are operational, no end-user PII */
  blockadeHints: Array<{ hintKey: string; message: string }>;
};

export function aggregateHealthForDiagnostics(
  items: Array<{ severity: "info" | "warning" | "critical"; checkKey: string; message: string }>
): LegalOperationalDiagnosticsSnapshot["health"] {
  let critical = 0;
  let warning = 0;
  let info = 0;
  const byCheckKey: Record<string, number> = {};
  for (const i of items) {
    if (i.severity === "critical") critical++;
    else if (i.severity === "warning") warning++;
    else info++;
    byCheckKey[i.checkKey] = (byCheckKey[i.checkKey] ?? 0) + 1;
  }
  return { critical, warning, info, byCheckKey };
}

export async function buildLegalOperationalDiagnosticsSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  healthItems: Array<{ severity: "info" | "warning" | "critical"; checkKey: string; message: string }>
): Promise<LegalOperationalDiagnosticsSnapshot> {
  const since7d = new Date(Date.now() - 7 * 864e5).toISOString();
  const [
    pack,
    ownership,
    queuePage,
    savedViews,
    p15Policy,
    presets,
    playbooks,
    autoVis,
    auditRows,
  ] = await Promise.all([
    fetchGovernanceReportingAndCapacity(supabase, tenantId),
    fetchOwnershipWorkloadMetrics(supabase, tenantId, userId),
    resolveLegalWorkQueuePaged(supabase, tenantId, userId, {}, "priority_desc", 1, 1),
    listLegalQueueSavedViews(supabase, tenantId, userId),
    import("./assignment-automation-resolution").then((m) => m.getEffectiveAssignmentAutomationPolicy(supabase, tenantId)),
    import("./assignment-automation-resolution").then((m) => m.listRoutingPresets(supabase, tenantId, userId)),
    import("./assignment-automation-resolution").then((m) => m.listTriagePlaybooks(supabase, tenantId, userId)),
    fetchAutomationVisibilityMetrics(supabase, tenantId),
    supabase
      .schema("legal")
      .from("tenant_legal_activation_audit")
      .select("event_type")
      .eq("tenant_id", tenantId)
      .gte("created_at", since7d),
  ]);

  const counts: Record<string, number> = {};
  for (const r of auditRows.data ?? []) {
    const row = r as { event_type: string };
    counts[row.event_type] = (counts[row.event_type] ?? 0) + 1;
  }
  const activationAudit7d = Object.entries(counts)
    .map(([eventType, count]) => ({ eventType, count }))
    .sort((a, b) => b.count - a.count);

  const health = aggregateHealthForDiagnostics(healthItems);
  const blockadeHints: Array<{ hintKey: string; message: string }> = [];
  for (const i of healthItems) {
    if (i.severity === "critical" || i.severity === "warning") {
      blockadeHints.push({ hintKey: i.checkKey, message: i.message });
    }
  }
  if (p15Policy.autoAssignDisabled && queuePage.pageInfo.totalCount > 0) {
    blockadeHints.push({
      hintKey: "automation_auto_assign_disabled",
      message: "",
    });
  }
  if (ownership.criticalUnassignedCount > 0) {
    blockadeHints.push({
      hintKey: "queue_critical_unassigned",
      message: String(ownership.criticalUnassignedCount),
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    health,
    queue: {
      openNonClosedTotal: queuePage.pageInfo.totalCount,
      unassignedBacklogCount: ownership.unassignedBacklogCount,
      assignedToMeCount: ownership.assignedToMeCount,
      criticalUnassignedCount: ownership.criticalUnassignedCount,
    },
    reporting: pack.reporting,
    automation: {
      automationLevel: p15Policy.automationLevel,
      allowQuickAssign: p15Policy.allowQuickAssign,
      allowPresetRouting: p15Policy.allowPresetRouting,
      autoAssignDisabled: p15Policy.autoAssignDisabled,
      presetCount: presets.length,
      playbookCount: playbooks.length,
      savedViewCount: savedViews.length,
      presetUsage30d: autoVis.presetUsageCount,
      playbookUsage30d: autoVis.playbookUsageCount,
      quickAssignAllowedCases30d: autoVis.quickAssignAllowedCases,
      blockedByPolicyCount: autoVis.blockedByPolicyCount,
    },
    activationAudit7d,
    blockadeHints,
  };
}
