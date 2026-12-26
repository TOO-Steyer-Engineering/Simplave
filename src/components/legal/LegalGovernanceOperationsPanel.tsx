"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import {
  getGovernanceReportingAndCapacityAction,
  getLegalWorkQueuePagedAction,
  disableAutoClosureAction,
  listLegalQueueSavedViewsAction,
  createLegalQueueSavedViewAction,
  updateLegalQueueSavedViewAction,
  deleteLegalQueueSavedViewAction,
  listLegalQueueAssignableUsersAction,
  setLegalQueueAssignmentAction,
  getWorkloadBalancingAndSuggestionsAction,
} from "@/lib/legal/actions";
import type {
  AssignableUser,
  GovernanceReportingMetrics,
  CapacityVisibilityMetrics,
  OwnershipWorkloadMetrics,
  LegalWorkQueueItem,
  LegalWorkQueuePagedResult,
  LegalWorkQueueFilter,
  LegalWorkQueueSort,
  LegalQueueSavedView,
  LegalQueueSavedViewVisibility,
  QueuePriorityBand,
} from "@/lib/legal/governance-work-queue";
import type {
  WorkloadBalancingMetrics,
  RoutingVisibilityMetrics,
  AssignmentSuggestion,
  EscalationRoutingHint,
} from "@/lib/legal/workload-balancing-suggestions";
import { canQuickAssign } from "@/lib/legal/assignment-automation-resolution";
import type { EffectiveAssignmentAutomationPolicy } from "@/lib/legal/assignment-automation-types";

type Props = {
  tenantId: string;
  initialReporting: GovernanceReportingMetrics;
  initialCapacity: CapacityVisibilityMetrics;
  initialOwnership: OwnershipWorkloadMetrics;
  initialWorkloadBalancing?: WorkloadBalancingMetrics;
  initialRoutingVisibility?: RoutingVisibilityMetrics;
  initialQueue: LegalWorkQueuePagedResult;
  initialSavedViews: LegalQueueSavedView[];
  initialAssignableUsers: AssignableUser[];
  initialSuggestionsByResolution?: Record<string, AssignmentSuggestion[]>;
  initialRoutingHintsByResolution?: Record<string, EscalationRoutingHint>;
  initialAssignmentAutomationPolicy?: EffectiveAssignmentAutomationPolicy;
  initialRoutingPresets?: import("@/lib/legal/assignment-automation-types").RoutingPreset[];
  initialTriagePlaybooks?: import("@/lib/legal/assignment-automation-types").TriagePlaybook[];
  initialAutomationVisibility?: import("@/lib/legal/assignment-automation-types").AutomationVisibilityMetrics;
};

type OptionalColId =
  | "caseType"
  | "resolutionStatus"
  | "slaStatus"
  | "dueDate"
  | "governance"
  | "autoClosure"
  | "updated"
  | "owner"
  | "team"
  | "assignedAt"
  | "ownershipState";

const OPTIONAL_COL_DEFAULT_ORDER: OptionalColId[] = [
  "caseType",
  "resolutionStatus",
  "slaStatus",
  "dueDate",
  "governance",
  "autoClosure",
  "updated",
  "owner",
  "team",
  "assignedAt",
  "ownershipState",
];

const STORAGE_KEY = "legal:p212:workQueueColumns:v1";

type ColumnPrefs = {
  order: OptionalColId[];
  hidden: OptionalColId[];
};

function loadColumnPrefs(): ColumnPrefs {
  if (typeof window === "undefined") {
    return { order: [...OPTIONAL_COL_DEFAULT_ORDER], hidden: [] };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { order: [...OPTIONAL_COL_DEFAULT_ORDER], hidden: [] };
    const p = JSON.parse(raw) as ColumnPrefs;
    const order = (p.order ?? []).filter((c): c is OptionalColId =>
      OPTIONAL_COL_DEFAULT_ORDER.includes(c as OptionalColId)
    );
    const hidden = (p.hidden ?? []).filter((c): c is OptionalColId =>
      OPTIONAL_COL_DEFAULT_ORDER.includes(c as OptionalColId)
    );
    for (const c of OPTIONAL_COL_DEFAULT_ORDER) {
      if (!order.includes(c)) order.push(c);
    }
    return { order, hidden };
  } catch {
    return { order: [...OPTIONAL_COL_DEFAULT_ORDER], hidden: [] };
  }
}

function saveColumnPrefs(prefs: ColumnPrefs) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

const SLA_KEYS: Record<string, string> = {
  on_track: "legal.settings.slaStatusOnTrack",
  approaching_due: "legal.settings.slaStatusApproachingDue",
  overdue: "legal.settings.slaStatusOverdue",
  governance_escalated: "legal.settings.slaStatusGovernanceEscalated",
};

const RES_KEYS: Record<string, string> = {
  open: "legal.settings.resolutionStatusOpen",
  in_review: "legal.settings.resolutionStatusInReview",
  confirmed: "legal.settings.resolutionStatusConfirmed",
  exception_granted: "legal.settings.resolutionStatusExceptionGranted",
  rejected: "legal.settings.resolutionStatusRejected",
  closed: "legal.settings.resolutionStatusClosed",
};

const CASE_KEYS: Record<string, string> = {
  snapshot_review: "legal.settings.reviewWorkflow",
  exception: "legal.settings.exceptionHandling",
  campaign: "legal.settings.acknowledgementCampaigns",
};

function priorityKey(band: QueuePriorityBand): string {
  switch (band) {
    case "critical":
      return "legal.settings.governanceQueuePriorityCritical";
    case "high":
      return "legal.settings.governanceQueuePriorityHigh";
    case "medium":
      return "legal.settings.governanceQueuePriorityMedium";
    default:
      return "legal.settings.governanceQueuePriorityNormal";
  }
}

export function LegalGovernanceOperationsPanel({
  tenantId,
  initialReporting,
  initialCapacity,
  initialOwnership,
  initialWorkloadBalancing = { totalAssigned: 0, overloadedAssignees: 0, underloadedAssignees: 0, assigneeDetails: [] },
  initialRoutingVisibility = { overloadedAssignees: 0, unassignedCriticalWithSuggestion: 0, routedEscalationsCount: 0, suggestionCoverage: 0 },
  initialQueue,
  initialSavedViews,
  initialAssignableUsers,
  initialSuggestionsByResolution = {},
  initialRoutingHintsByResolution = {},
  initialAssignmentAutomationPolicy,
  initialRoutingPresets = [],
  initialTriagePlaybooks = [],
  initialAutomationVisibility = { presetUsageCount: 0, playbookUsageCount: 0, quickAssignAllowedCases: 0, routedByPresetCount: 0, blockedByPolicyCount: 0 },
}: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [pending, startTransition] = useTransition();
  const [reporting, setReporting] = useState(initialReporting);
  const [capacity, setCapacity] = useState(initialCapacity);
  const [ownership, setOwnership] = useState(initialOwnership);
  const [queue, setQueue] = useState(initialQueue.items);
  const [pageInfo, setPageInfo] = useState(initialQueue.pageInfo);
  const [savedViews, setSavedViews] = useState(initialSavedViews);
  const [assignableUsers, setAssignableUsers] = useState(initialAssignableUsers);
  const [activeViewId, setActiveViewId] = useState<string>("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [colPrefs, setColPrefs] = useState<ColumnPrefs>({
    order: [...OPTIONAL_COL_DEFAULT_ORDER],
    hidden: [],
  });

  const [caseIdContains, setCaseIdContains] = useState("");
  const [dueBucket, setDueBucket] = useState<LegalWorkQueueFilter["dueBucket"]>("any");
  const [governanceState, setGovernanceState] = useState<LegalWorkQueueFilter["governanceState"]>("any");
  const [autoClosureState, setAutoClosureState] = useState<LegalWorkQueueFilter["autoClosureState"]>("any");
  const [ownershipStates, setOwnershipStates] = useState<Array<"unassigned" | "assigned_to_me" | "assigned_to_others">>([]);
  const [assignedUserId, setAssignedUserId] = useState("");
  const [teamKeys, setTeamKeys] = useState<string[]>([]);
  const [caseTypes, setCaseTypes] = useState<Array<"snapshot_review" | "exception" | "campaign">>([]);
  const [resolutionStatuses, setResolutionStatuses] = useState<Array<"open" | "in_review" | "confirmed" | "exception_granted" | "rejected" | "closed">>([]);
  const [reviewStatuses, setReviewStatuses] = useState<Array<"open" | "reviewed" | "confirmed" | "escalated">>([]);
  const [exceptionStates, setExceptionStates] = useState<Array<"none" | "exception_granted" | "rejected" | "open">>([]);
  const [escalatedOnly, setEscalatedOnly] = useState(false);
  const [autoClosureOnly, setAutoClosureOnly] = useState(false);
  const [sort, setSort] = useState<LegalWorkQueueSort>("priority_desc");
  const [pageSize, setPageSize] = useState(25);
  const [viewName, setViewName] = useState("");
  const [viewVisibility, setViewVisibility] = useState<LegalQueueSavedViewVisibility>("personal");
  const [assignmentDraft, setAssignmentDraft] = useState<Record<string, { assigneeUserId: string; teamKey: string; note: string }>>({});
  const [workloadBalancing, setWorkloadBalancing] = useState(initialWorkloadBalancing);
  const [routingVisibility, setRoutingVisibility] = useState(initialRoutingVisibility);
  const [suggestionsByResolution, setSuggestionsByResolution] = useState(initialSuggestionsByResolution);
  const [routingHintsByResolution, setRoutingHintsByResolution] = useState(initialRoutingHintsByResolution);
  const assignmentAutomationPolicy = initialAssignmentAutomationPolicy ?? {
    tenantId,
    automationLevel: "suggestion_only" as const,
    allowQuickAssign: false,
    allowPresetRouting: false,
    autoAssignDisabled: true,
    isDefault: true,
    updatedAt: null,
    updatedBy: null,
  };

  useEffect(() => {
    setColPrefs(loadColumnPrefs());
  }, []);

  const buildFilter = useCallback((): LegalWorkQueueFilter => {
    const f: LegalWorkQueueFilter = {};
    if (caseIdContains.trim()) f.caseIdContains = caseIdContains.trim();
    if (caseTypes.length) f.caseTypes = caseTypes;
    if (resolutionStatuses.length) f.resolutionStatuses = resolutionStatuses;
    if (reviewStatuses.length) f.reviewStatuses = reviewStatuses;
    if (exceptionStates.length) f.exceptionStates = exceptionStates;
    if (dueBucket && dueBucket !== "any") f.dueBucket = dueBucket;
    if (governanceState && governanceState !== "any") f.governanceState = governanceState;
    if (autoClosureState && autoClosureState !== "any") f.autoClosureState = autoClosureState;
    if (ownershipStates.length) f.ownershipStates = ownershipStates;
    if (assignedUserId) f.assignedUserId = assignedUserId;
    if (teamKeys.length) f.teamKeys = teamKeys;
    if (escalatedOnly) f.governanceEscalatedOnly = true;
    if (autoClosureOnly) f.autoClosureEligibleOnly = true;
    return f;
  }, [
    caseIdContains,
    caseTypes,
    resolutionStatuses,
    reviewStatuses,
    exceptionStates,
    dueBucket,
    governanceState,
    autoClosureState,
    ownershipStates,
    assignedUserId,
    teamKeys,
    escalatedOnly,
    autoClosureOnly,
  ]);

  const refreshAll = useCallback(() => {
    startTransition(async () => {
      setMessage(null);
      const [pack, rows, views, users, p14] = await Promise.all([
        getGovernanceReportingAndCapacityAction(tenantId),
        getLegalWorkQueuePagedAction(tenantId, buildFilter(), sort, pageInfo.page, pageSize),
        listLegalQueueSavedViewsAction(tenantId),
        listLegalQueueAssignableUsersAction(tenantId),
        getWorkloadBalancingAndSuggestionsAction(tenantId),
      ]);
      if (pack) {
        setReporting(pack.reporting);
        setCapacity(pack.capacity);
        setOwnership(pack.ownership);
      }
      if (rows) {
        setQueue(rows.items);
        setPageInfo(rows.pageInfo);
      }
      if (views) setSavedViews(views);
      if (users) setAssignableUsers(users);
      if (p14) {
        setWorkloadBalancing(p14.workloadBalancing);
        setRoutingVisibility(p14.routingVisibility);
        setSuggestionsByResolution(p14.suggestionsByResolution);
        setRoutingHintsByResolution(p14.routingHintsByResolution);
      }
    });
  }, [tenantId, buildFilter, sort, pageInfo.page, pageSize]);

  const fetchQueue = (nextSort: LegalWorkQueueSort, nextPage = 1, nextPageSize = pageSize) => {
    startTransition(async () => {
      setMessage(null);
      const rows = await getLegalWorkQueuePagedAction(
        tenantId,
        buildFilter(),
        nextSort,
        nextPage,
        nextPageSize
      );
      if (rows) {
        setQueue(rows.items);
        setPageInfo(rows.pageInfo);
      }
    });
  };

  const applyQueueFilters = () => {
    fetchQueue(sort, 1, pageSize);
  };

  /** P2.Final: personal quick entry points — uses existing filter semantics, no new queue logic */
  const applyQuickFilterPreset = useCallback(
    (kind: "my_cases" | "unassigned" | "overdue" | "escalated") => {
      setActiveViewId("");
      setCaseIdContains("");
      setCaseTypes([]);
      setResolutionStatuses([]);
      setReviewStatuses([]);
      setExceptionStates([]);
      setAssignedUserId("");
      setTeamKeys([]);
      setGovernanceState("any");
      setAutoClosureState("any");
      setAutoClosureOnly(false);
      if (kind === "my_cases") {
        setOwnershipStates(["assigned_to_me"]);
        setDueBucket("any");
        setEscalatedOnly(false);
      } else if (kind === "unassigned") {
        setOwnershipStates(["unassigned"]);
        setDueBucket("any");
        setEscalatedOnly(false);
      } else if (kind === "overdue") {
        setOwnershipStates([]);
        setDueBucket("overdue");
        setEscalatedOnly(false);
      } else {
        setOwnershipStates([]);
        setDueBucket("any");
        setEscalatedOnly(true);
      }
      const f: LegalWorkQueueFilter =
        kind === "my_cases"
          ? { ownershipStates: ["assigned_to_me"] }
          : kind === "unassigned"
            ? { ownershipStates: ["unassigned"] }
            : kind === "overdue"
              ? { dueBucket: "overdue" }
              : { governanceEscalatedOnly: true };
      startTransition(async () => {
        setMessage(null);
        const [pack, rows, users, p14] = await Promise.all([
          getGovernanceReportingAndCapacityAction(tenantId),
          getLegalWorkQueuePagedAction(tenantId, f, sort, 1, pageSize),
          listLegalQueueAssignableUsersAction(tenantId),
          getWorkloadBalancingAndSuggestionsAction(tenantId),
        ]);
        if (pack) {
          setReporting(pack.reporting);
          setCapacity(pack.capacity);
          setOwnership(pack.ownership);
        }
        if (rows) {
          setQueue(rows.items);
          setPageInfo(rows.pageInfo);
        }
        if (users) setAssignableUsers(users);
        if (p14) {
          setWorkloadBalancing(p14.workloadBalancing);
          setRoutingVisibility(p14.routingVisibility);
          setSuggestionsByResolution(p14.suggestionsByResolution);
          setRoutingHintsByResolution(p14.routingHintsByResolution);
        }
      });
    },
    [tenantId, sort, pageSize]
  );

  const resetFilters = () => {
    setCaseIdContains("");
    setCaseTypes([]);
    setResolutionStatuses([]);
    setReviewStatuses([]);
    setExceptionStates([]);
    setDueBucket("any");
    setGovernanceState("any");
    setAutoClosureState("any");
    setOwnershipStates([]);
    setAssignedUserId("");
    setTeamKeys([]);
    setEscalatedOnly(false);
    setAutoClosureOnly(false);
    setSort("priority_desc");
    setActiveViewId("");
    fetchQueue("priority_desc", 1, pageSize);
  };

  const toggleMulti = <T extends string>(arr: T[], value: T, set: (next: T[]) => void) => {
    if (arr.includes(value)) set(arr.filter((x) => x !== value));
    else set([...arr, value]);
  };

  const toggleColHidden = (id: OptionalColId) => {
    setColPrefs((prev) => {
      const hidden = prev.hidden.includes(id)
        ? prev.hidden.filter((x) => x !== id)
        : [...prev.hidden, id];
      const next = { ...prev, hidden };
      saveColumnPrefs(next);
      return next;
    });
  };

  const moveCol = (id: OptionalColId, dir: -1 | 1) => {
    setColPrefs((prev) => {
      const order = [...prev.order];
      const i = order.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return prev;
      [order[i], order[j]] = [order[j]!, order[i]!];
      const next = { ...prev, order };
      saveColumnPrefs(next);
      return next;
    });
  };

  const onDragStartOptional = (e: React.DragEvent, id: OptionalColId) => {
    e.dataTransfer.setData("text/col", id);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDropOptional = (e: React.DragEvent, targetId: OptionalColId) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData("text/col") as OptionalColId;
    if (!sourceId || sourceId === targetId) return;
    setColPrefs((prev) => {
      const order = prev.order.filter((c) => c !== sourceId);
      const ti = order.indexOf(targetId);
      order.splice(ti, 0, sourceId);
      const next = { ...prev, order };
      saveColumnPrefs(next);
      return next;
    });
  };

  const visibleOptionalOrder = useMemo(
    () => colPrefs.order.filter((c) => !colPrefs.hidden.includes(c)),
    [colPrefs]
  );

  const metricTiles = useMemo(
    () => [
      { label: t("legal.settings.governanceMetricOpen"), value: reporting.openCount, warn: false },
      {
        label: t("legal.settings.governanceMetricDueSoon"),
        value: reporting.approachingDueCount,
        warn: reporting.approachingDueCount > 0,
      },
      {
        label: t("legal.settings.governanceMetricOverdue"),
        value: reporting.overdueCount,
        warn: reporting.overdueCount > 0,
      },
      {
        label: t("legal.settings.governanceMetricEscalated"),
        value: reporting.governanceEscalatedCount,
        warn: reporting.governanceEscalatedCount > 0,
      },
      {
        label: t("legal.settings.governanceMetricClosureEligible"),
        value: reporting.autoClosureEligibleCount,
        warn: false,
      },
      {
        label: t("legal.settings.governanceMetricResolvedRecent"),
        value: reporting.recentlyResolvedCount,
        warn: false,
      },
      {
        label: t("legal.settings.governanceMetricOpenReviews"),
        value: reporting.openReviewCount,
        warn: reporting.openReviewCount > 0,
      },
    ],
    [reporting, t]
  );

  const capacityTiles = useMemo(
    () => [
      { label: t("legal.settings.governanceCapacityTotal"), value: capacity.totalActiveCases },
      { label: t("legal.settings.governanceCapacityCritical"), value: capacity.criticalCases },
      { label: t("legal.settings.governanceCapacityDueSoon"), value: capacity.dueSoonCases },
      {
        label: t("legal.settings.governanceCapacityClosureEligible"),
        value: capacity.autoClosureEligibleCases,
      },
      { label: t("legal.settings.governanceCapacityResolvedRecent"), value: capacity.resolvedRecently },
    ],
    [capacity, t]
  );

  const reviewHref = (row: LegalWorkQueueItem) =>
    row.caseType === "snapshot_review" ? `#legal-audit-review-${row.caseId}` : "#legal-resolution-closure";

  const handleDisableAuto = (resolutionId: string) => {
    startTransition(async () => {
      setMessage(null);
      const result = await disableAutoClosureAction(tenantId, resolutionId);
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        refreshAll();
      } else {
        setMessage({ type: "error", text: result.error });
      }
    });
  };

  const activeConfig = useMemo(
    () => ({
      filter: buildFilter(),
      sort,
      pageSize,
      columnOrder: colPrefs.order,
      hiddenColumns: colPrefs.hidden,
    }),
    [buildFilter, sort, pageSize, colPrefs]
  );

  const applySavedView = (view: LegalQueueSavedView) => {
    setActiveViewId(view.id);
    setSort(view.config.sort);
    setPageSize(view.config.pageSize);
    setCaseIdContains(view.config.filter.caseIdContains ?? "");
    setCaseTypes(view.config.filter.caseTypes ?? []);
    setResolutionStatuses(view.config.filter.resolutionStatuses ?? []);
    setReviewStatuses(view.config.filter.reviewStatuses ?? []);
    setExceptionStates(view.config.filter.exceptionStates ?? []);
    setDueBucket(view.config.filter.dueBucket ?? "any");
    setGovernanceState(view.config.filter.governanceState ?? "any");
    setAutoClosureState(view.config.filter.autoClosureState ?? "any");
    setOwnershipStates(view.config.filter.ownershipStates ?? []);
    setAssignedUserId(view.config.filter.assignedUserId ?? "");
    setTeamKeys(view.config.filter.teamKeys ?? []);
    setEscalatedOnly(Boolean(view.config.filter.governanceEscalatedOnly));
    setAutoClosureOnly(Boolean(view.config.filter.autoClosureEligibleOnly));
    const nextPrefs: ColumnPrefs = {
      order: view.config.columnOrder.length ? (view.config.columnOrder as OptionalColId[]) : [...OPTIONAL_COL_DEFAULT_ORDER],
      hidden: view.config.hiddenColumns as OptionalColId[],
    };
    setColPrefs(nextPrefs);
    saveColumnPrefs(nextPrefs);
    setTimeout(() => fetchQueue(view.config.sort, 1, view.config.pageSize), 0);
  };

  const createView = () => {
    startTransition(async () => {
      setMessage(null);
      const created = await createLegalQueueSavedViewAction(tenantId, {
        name: viewName,
        visibility: viewVisibility,
        ...activeConfig,
      });
      if (!created) {
        setMessage({ type: "error", text: t("legal.settings.governanceSavedViewCreateError") });
        return;
      }
      const all = await listLegalQueueSavedViewsAction(tenantId);
      if (all) setSavedViews(all);
      setActiveViewId(created.id);
      setMessage({ type: "success", text: t("legal.settings.governanceSavedViewCreated") });
    });
  };

  const updateView = () => {
    if (!activeViewId) return;
    startTransition(async () => {
      const updated = await updateLegalQueueSavedViewAction(tenantId, activeViewId, {
        name: viewName || (savedViews.find((x) => x.id === activeViewId)?.name ?? "View"),
        visibility: viewVisibility,
        ...activeConfig,
      });
      if (!updated) {
        setMessage({ type: "error", text: t("legal.settings.governanceSavedViewUpdateError") });
        return;
      }
      const all = await listLegalQueueSavedViewsAction(tenantId);
      if (all) setSavedViews(all);
      setMessage({ type: "success", text: t("legal.settings.governanceSavedViewUpdated") });
    });
  };

  const deleteView = () => {
    if (!activeViewId) return;
    startTransition(async () => {
      const result = await deleteLegalQueueSavedViewAction(tenantId, activeViewId);
      if (!result.ok) {
        setMessage({ type: "error", text: t("legal.settings.governanceSavedViewDeleteError") });
        return;
      }
      setActiveViewId("");
      const all = await listLegalQueueSavedViewsAction(tenantId);
      if (all) setSavedViews(all);
      setMessage({ type: "success", text: t("legal.settings.governanceSavedViewDeleted") });
    });
  };

  const setAssignmentDraftField = (
    resolutionId: string,
    key: "assigneeUserId" | "teamKey" | "note",
    value: string
  ) => {
    setAssignmentDraft((prev) => ({
      ...prev,
      [resolutionId]: {
        assigneeUserId: prev[resolutionId]?.assigneeUserId ?? "",
        teamKey: prev[resolutionId]?.teamKey ?? "",
        note: prev[resolutionId]?.note ?? "",
        [key]: value,
      },
    }));
  };

  const applyAssignment = (row: LegalWorkQueueItem, action: "assign" | "reassign" | "unassign" | "self_assign") => {
    startTransition(async () => {
      const draft = assignmentDraft[row.resolutionId] ?? { assigneeUserId: "", teamKey: "", note: "" };
      const res = await setLegalQueueAssignmentAction({
        tenantId,
        resolutionId: row.resolutionId,
        action,
        assigneeUserId: action === "unassign" ? null : draft.assigneeUserId || null,
        assignmentNote: draft.note || null,
        teamKey: draft.teamKey || null,
      });
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({ type: "success", text: t("common.saved") });
      refreshAll();
    });
  };

  const applyAssignmentFromSuggestion = (row: LegalWorkQueueItem, suggestion: AssignmentSuggestion, sourceHint: "suggestion" | "routing") => {
    startTransition(async () => {
      const res = await setLegalQueueAssignmentAction({
        tenantId,
        resolutionId: row.resolutionId,
        action: "assign",
        assigneeUserId: suggestion.assigneeUserId,
        assignmentNote: suggestion.reasonLabel,
        teamKey: row.assigneeTeamKey || null,
        sourceHint,
      });
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({ type: "success", text: t("common.saved") });
      refreshAll();
    });
  };

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">{t("legal.settings.governanceOperationsTitle")}</h3>
          <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.governanceOperationsHelp")}</p>
        </div>
        <Button variant="outline" size="sm" className="inline-flex items-center justify-center" type="button" onClick={refreshAll} disabled={pending}>
          {pending ? t("common.loading") : t("legal.settings.governanceQueueRefresh")}
        </Button>
      </div>

      {message && (
        <p
          className={`mt-2 text-sm ${message.type === "success" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}
        >
          {message.text}
        </p>
      )}

      <section className="mt-4" aria-label={t("legal.settings.governanceReportingSection")}>
        <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("legal.settings.governanceReportingSection")}
        </h4>
        <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.governanceMetricsCoreCaption")}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
          {metricTiles.map((m) => (
            <div
              key={m.label}
              className={`rounded-lg border px-2 py-2 text-sm ${
                m.warn ? "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]" : "border-[var(--shell-border-subtle)]"
              }`}
            >
              <div className="text-xs text-[var(--shell-text-muted)]">{m.label}</div>
              <div className="text-lg font-semibold tabular-nums">{m.value}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-4" aria-label={t("legal.settings.governanceCapacitySection")}>
        <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("legal.settings.governanceCapacitySection")}
        </h4>
        <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.governanceMetricsCapacityCaption")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {capacityTiles.map((c) => (
            <div
              key={c.label}
              className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm"
            >
              <span className="text-[var(--shell-text-muted)]">{c.label}: </span>
              <span className="font-medium tabular-nums">{c.value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-4" aria-label={t("legal.settings.assignmentOwnershipSection")}>
        <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("legal.settings.assignmentOwnershipSection")}
        </h4>
        <div className="mt-2 flex flex-wrap gap-2">
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.unassignedBacklogCount")}: </span>
            <span className="font-medium tabular-nums">{ownership.unassignedBacklogCount}</span>
          </div>
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.assignedToMeCount")}: </span>
            <span className="font-medium tabular-nums">{ownership.assignedToMeCount}</span>
          </div>
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.assignedToOthersCount")}: </span>
            <span className="font-medium tabular-nums">{ownership.assignedToOthersCount}</span>
          </div>
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.criticalUnassignedCount")}: </span>
            <span className="font-medium tabular-nums">{ownership.criticalUnassignedCount}</span>
          </div>
        </div>
      </section>

      <section className="mt-4" aria-label={t("legal.settings.workloadBalancingSection")}>
        <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("legal.settings.workloadBalancingSection")}
        </h4>
        <div className="mt-2 flex flex-wrap gap-2">
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.overloadedAssignees")}: </span>
            <span className="font-medium tabular-nums">{routingVisibility.overloadedAssignees}</span>
          </div>
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.unassignedCriticalWithSuggestion")}: </span>
            <span className="font-medium tabular-nums">{routingVisibility.unassignedCriticalWithSuggestion}</span>
          </div>
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.routedEscalationsCount")}: </span>
            <span className="font-medium tabular-nums">{routingVisibility.routedEscalationsCount}</span>
          </div>
          <div className="rounded-lg border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.suggestionCoverage")}: </span>
            <span className="font-medium tabular-nums">{(routingVisibility.suggestionCoverage * 100).toFixed(0)}%</span>
          </div>
        </div>
      </section>

      <section className="mt-6" aria-label={t("legal.settings.governanceWorkQueueSection")}>
        <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("legal.settings.governanceWorkQueueSection")}
        </h4>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.governanceWorkQueueHelp")}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--shell-text-muted)]">{t("legal.settings.governanceQuickFiltersLabel")}:</span>
          <Button variant="outline" size="sm" type="button" disabled={pending} onClick={() => applyQuickFilterPreset("my_cases")}>
            {t("legal.settings.governanceQuickFilterMyCases")}
          </Button>
          <Button variant="outline" size="sm" type="button" disabled={pending} onClick={() => applyQuickFilterPreset("unassigned")}>
            {t("legal.settings.governanceQuickFilterUnassigned")}
          </Button>
          <Button variant="outline" size="sm" type="button" disabled={pending} onClick={() => applyQuickFilterPreset("overdue")}>
            {t("legal.settings.governanceQuickFilterOverdue")}
          </Button>
          <Button variant="outline" size="sm" type="button" disabled={pending} onClick={() => applyQuickFilterPreset("escalated")}>
            {t("legal.settings.governanceQuickFilterEscalated")}
          </Button>
        </div>
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.savedViewsHint")}</p>

        <div className="mt-3 flex flex-wrap items-end gap-3 border-b border-[var(--shell-border-subtle)] pb-3">
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceSavedViews")}</span>
            <NativeSelect
              value={activeViewId}
              onChange={(e) => {
                const id = e.target.value;
                setActiveViewId(id);
                const v = savedViews.find((x) => x.id === id);
                if (v) {
                  setViewName(v.name);
                  setViewVisibility(v.visibility);
                  applySavedView(v);
                }
              }}
              className="mt-0.5 block min-w-48 rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="">{t("legal.settings.governanceSavedViewNone")}</option>
              {savedViews.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceSavedViewName")}</span>
            <input
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              className="mt-0.5 block w-40 rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            />
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceSavedViewVisibility")}</span>
            <NativeSelect
              value={viewVisibility}
              onChange={(e) => setViewVisibility(e.target.value as LegalQueueSavedViewVisibility)}
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="personal">{t("legal.settings.governanceSavedViewPersonal")}</option>
              <option value="tenant">{t("legal.settings.governanceSavedViewTenant")}</option>
            </NativeSelect>
          </label>
          <button type="button" onClick={createView} className="rounded-lg border border-input px-2 py-1 text-xs">
            {t("legal.settings.governanceSavedViewCreate")}
          </button>
          <button type="button" onClick={updateView} disabled={!activeViewId} className="rounded-lg border border-input px-2 py-1 text-xs disabled:opacity-50">
            {t("legal.settings.governanceSavedViewUpdate")}
          </button>
          <button type="button" onClick={deleteView} disabled={!activeViewId} className="rounded-lg border border-input px-2 py-1 text-xs disabled:opacity-50">
            {t("legal.settings.governanceSavedViewDelete")}
          </button>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceQueueCaseFilter")}</span>
            <input
              value={caseIdContains}
              onChange={(e) => setCaseIdContains(e.target.value)}
              className="mt-0.5 block w-40 rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            />
          </label>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["snapshot_review", "exception", "campaign"] as const).map((ct) => (
              <label key={ct} className="flex items-center gap-1">
                <Checkbox checked={caseTypes.includes(ct)} onCheckedChange={(checked) => toggleMulti(caseTypes, ct, setCaseTypes)}
                  
                  
                  
                 />
                {t(CASE_KEYS[ct])}
              </label>
            ))}
          </div>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.assignedUserFilter")}</span>
            <NativeSelect
              value={assignedUserId}
              onChange={(e) => setAssignedUserId(e.target.value)}
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="">{t("legal.settings.governanceQueueDueAny")}</option>
              {assignableUsers.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </NativeSelect>
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.assignmentTeamKey")}</span>
            <input
              value={teamKeys.join(",")}
              onChange={(e) =>
                setTeamKeys(
                  e.target.value
                    .split(",")
                    .map((x) => x.trim())
                    .filter((x) => x.length > 0)
                )
              }
              className="mt-0.5 block w-32 rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            />
          </label>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["unassigned", "assigned_to_me", "assigned_to_others"] as const).map((st) => (
              <label key={st} className="flex items-center gap-1">
                <Checkbox checked={ownershipStates.includes(st)} onCheckedChange={(checked) => toggleMulti(ownershipStates, st, setOwnershipStates)}
                  
                  
                  
                 />
                {t(`legal.settings.ownershipState.${st}`)}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["open", "in_review", "confirmed", "exception_granted", "rejected", "closed"] as const).map((st) => (
              <label key={st} className="flex items-center gap-1">
                <Checkbox checked={resolutionStatuses.includes(st)} onCheckedChange={(checked) => toggleMulti(resolutionStatuses, st, setResolutionStatuses)}
                  
                  
                  
                 />
                {t(RES_KEYS[st])}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["open", "reviewed", "confirmed", "escalated"] as const).map((st) => (
              <label key={st} className="flex items-center gap-1">
                <Checkbox checked={reviewStatuses.includes(st)} onCheckedChange={(checked) => toggleMulti(reviewStatuses, st, setReviewStatuses)}
                  
                  
                  
                 />
                {st}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["none", "exception_granted", "rejected", "open"] as const).map((st) => (
              <label key={st} className="flex items-center gap-1">
                <Checkbox checked={exceptionStates.includes(st)} onCheckedChange={(checked) => toggleMulti(exceptionStates, st, setExceptionStates)}
                  
                  
                  
                 />
                {st}
              </label>
            ))}
          </div>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceQueuePageSize")}</span>
            <NativeSelect
              value={pageSize}
              onChange={(e) => {
                const s = Number(e.target.value);
                setPageSize(s);
                fetchQueue(sort, 1, s);
              }}
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </NativeSelect>
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceQueueDueFilter")}</span>
            <NativeSelect
              value={dueBucket ?? "any"}
              onChange={(e) =>
                setDueBucket(e.target.value as LegalWorkQueueFilter["dueBucket"])
              }
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="any">{t("legal.settings.governanceQueueDueAny")}</option>
              <option value="overdue">{t("legal.settings.governanceQueueDueOverdue")}</option>
              <option value="due_soon">{t("legal.settings.governanceQueueDueSoon")}</option>
              <option value="on_track">{t("legal.settings.governanceQueueOnTrack")}</option>
            </NativeSelect>
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceMetricEscalated")}</span>
            <NativeSelect
              value={governanceState ?? "any"}
              onChange={(e) => setGovernanceState(e.target.value as LegalWorkQueueFilter["governanceState"])}
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="any">{t("legal.settings.governanceQueueDueAny")}</option>
              <option value="escalated">{t("legal.settings.governanceQueueEscalatedOnly")}</option>
              <option value="not_escalated">{t("legal.settings.governanceQueueNotEscalated")}</option>
            </NativeSelect>
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.disableAutoClosure")}</span>
            <NativeSelect
              value={autoClosureState ?? "any"}
              onChange={(e) => setAutoClosureState(e.target.value as LegalWorkQueueFilter["autoClosureState"])}
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="any">{t("legal.settings.governanceQueueDueAny")}</option>
              <option value="eligible">{t("legal.settings.governanceQueueAutoClosureOnly")}</option>
              <option value="not_eligible">{t("legal.settings.governanceQueueAutoClosureNotEligible")}</option>
            </NativeSelect>
          </label>
          <label className="flex items-center gap-1 text-xs">
            <Checkbox checked={escalatedOnly} onCheckedChange={(checked) => setEscalatedOnly(Boolean(checked))}
              
              
              
             />
            {t("legal.settings.governanceQueueEscalatedOnly")}
          </label>
          <label className="flex items-center gap-1 text-xs">
            <Checkbox checked={autoClosureOnly} onCheckedChange={(checked) => setAutoClosureOnly(Boolean(checked))}
              
              
              
             />
            {t("legal.settings.governanceQueueAutoClosureOnly")}
          </label>
          <label className="block text-xs">
            <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.governanceQueueSort")}</span>
            <NativeSelect
              value={sort}
              onChange={(e) => {
                const next = e.target.value as LegalWorkQueueSort;
                setSort(next);
                fetchQueue(next);
              }}
              className="mt-0.5 block rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-950"
            >
              <option value="priority_desc">{t("legal.settings.governanceQueueSortPriority")}</option>
              <option value="due_date_asc">{t("legal.settings.governanceQueueSortDue")}</option>
              <option value="updated_desc">{t("legal.settings.governanceQueueUpdated")}</option>
            </NativeSelect>
          </label>
          <Button variant="default" size="sm" type="button" onClick={applyQueueFilters} disabled={pending}>
            {t("legal.settings.governanceQueueApplyFilters")}
          </Button>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-input px-3 py-1.5 text-xs"
          >
            {t("legal.settings.governanceQueueReset")}
          </button>
        </div>

        <details className="mt-2 rounded-lg border border-[var(--shell-border-subtle)] p-2 text-sm">
          <summary className="cursor-pointer font-medium text-[var(--shell-text-secondary)]">
            {t("legal.settings.governanceQueueColumnSettings")}
          </summary>
          <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.governanceQueueColumnSettingsHelp")}</p>
          <ul className="mt-2 space-y-1">
            {OPTIONAL_COL_DEFAULT_ORDER.map((id) => (
              <li key={id} className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1">
                  <Checkbox checked={!colPrefs.hidden.includes(id)} onCheckedChange={(checked) => toggleColHidden(id)}
                    
                    
                    
                   />
                  {t(`legal.settings.governanceQueueCol.${id}`)}
                </label>
                <button
                  type="button"
                  className="text-xs text-company-primary"
                  onClick={() => moveCol(id, -1)}
                >
                  {t("legal.settings.governanceQueueColMoveUp")}
                </button>
                <button
                  type="button"
                  className="text-xs text-company-primary"
                  onClick={() => moveCol(id, 1)}
                >
                  {t("legal.settings.governanceQueueColMoveDown")}
                </button>
              </li>
            ))}
          </ul>
        </details>

        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)]">
                <th className="sticky left-0 z-10 bg-[var(--shell-card-bg)] px-2 py-2 font-medium">
                  {t("legal.settings.governanceQueueCol.case")}
                </th>
                <th className="px-2 py-2 font-medium">{t("legal.settings.governanceQueueCol.priority")}</th>
                {visibleOptionalOrder.map((col) => (
                  <th
                    key={col}
                    draggable
                    onDragStart={(e) => onDragStartOptional(e, col)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => onDropOptional(e, col)}
                    className="cursor-grab px-2 py-2 font-medium text-[var(--shell-text-secondary)]"
                  >
                    {t(`legal.settings.governanceQueueCol.${col}`)}
                  </th>
                ))}
                <th className="px-2 py-2 font-medium">{t("legal.settings.governanceQueueCol.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {queue.length === 0 ? (
                <tr>
                  <td colSpan={3 + visibleOptionalOrder.length} className="px-2 py-6 text-center text-[var(--shell-text-muted)]">
                    <div className="font-medium">{t("legal.settings.governanceQueueNoItems")}</div>
                    <div className="mt-1 text-xs">{t("legal.settings.governanceEmptyQueue")}</div>
                  </td>
                </tr>
              ) : (
                queue.map((row) => (
                  <tr key={row.resolutionId} className="border-b border-[var(--shell-border-subtle)]">
                    <td className="sticky left-0 z-10 bg-[var(--shell-card-bg)] px-2 py-2 font-mono text-xs">
                      {row.caseId.slice(0, 10)}
                      {row.slaIsVirtual && (
                        <span className="ml-1 text-[10px] text-[var(--shell-text-muted)]" title={t("legal.settings.governanceQueueSlaVirtual")}>
                          *
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs ${
                          row.queuePriorityBand === "critical"
                            ? "ui-status ui-status--bad"
                            : row.queuePriorityBand === "high"
                              ? "ui-status ui-status--warn"
                              : "bg-[var(--color-neutral-100)]"
                        }`}
                      >
                        {t(priorityKey(row.queuePriorityBand))}
                      </span>
                    </td>
                    {visibleOptionalOrder.map((col) => (
                      <td key={col} className="px-2 py-2 text-xs">
                        {col === "caseType" && t(CASE_KEYS[row.caseType] ?? row.caseType)}
                        {col === "resolutionStatus" &&
                          t(RES_KEYS[row.resolutionStatus] ?? row.resolutionStatus)}
                        {col === "slaStatus" && t(SLA_KEYS[row.slaStatus] ?? SLA_KEYS.on_track)}
                        {col === "dueDate" &&
                          (row.targetResolutionAt
                            ? fmt.date(row.targetResolutionAt)
                            : "–")}
                        {col === "governance" &&
                          (row.governanceEscalatedAt ? t("legal.settings.governanceQueueYes") : "–")}
                        {col === "autoClosure" &&
                          (row.autoClosureEligible ? t("legal.settings.governanceQueueYes") : "–")}
                        {col === "updated" && fmt.dateTime(row.updatedAt)}
                        {col === "owner" && (row.assigneeName ?? "–")}
                        {col === "team" && (row.assigneeTeamKey ?? "–")}
                        {col === "assignedAt" && (row.assignedAt ? fmt.dateTime(row.assignedAt) : "–")}
                        {col === "ownershipState" && t(`legal.settings.ownershipState.${row.ownershipState}`)}
                      </td>
                    ))}
                    <td className="px-2 py-2">
                      <div className="flex flex-wrap gap-1">
                        <a
                          href={reviewHref(row)}
                          className="rounded ui-surface-brand-tint px-2 py-0.5 text-xs text-company-primary hover:underline dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_18%,transparent)] dark:text-[var(--theme-badge-soft-text)]"
                        >
                          {t("legal.settings.governanceQueueOpenTarget")}
                        </a>
                        {(row.resolutionStatus === "confirmed" ||
                          row.resolutionStatus === "exception_granted") &&
                          row.autoClosureEligible && (
                            <button
                              type="button"
                              onClick={() => handleDisableAuto(row.resolutionId)}
                              disabled={pending}
                              className="rounded px-2 py-0.5 text-xs text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)] disabled:opacity-50"
                            >
                              {t("legal.settings.disableAutoClosure")}
                            </button>
                          )}
                        <NativeSelect
                          value={assignmentDraft[row.resolutionId]?.assigneeUserId ?? row.assigneeUserId ?? ""}
                          onChange={(e) => setAssignmentDraftField(row.resolutionId, "assigneeUserId", e.target.value)}
                          className="rounded-lg border border-input px-1 py-0.5 text-xs dark:bg-gray-950"
                        >
                          <option value="">{t("legal.settings.assignmentUnassigned")}</option>
                          {assignableUsers.map((u) => (
                            <option key={u.id} value={u.id}>{u.label}</option>
                          ))}
                        </NativeSelect>
                        <input
                          value={assignmentDraft[row.resolutionId]?.teamKey ?? row.assigneeTeamKey ?? ""}
                          onChange={(e) => setAssignmentDraftField(row.resolutionId, "teamKey", e.target.value)}
                          placeholder={t("legal.settings.assignmentTeamKey")}
                          className="w-20 rounded-lg border border-input px-1 py-0.5 text-xs dark:bg-gray-950"
                        />
                        <button
                          type="button"
                          onClick={() => applyAssignment(row, row.assigneeUserId ? "reassign" : "assign")}
                          className="rounded-lg border border-input px-2 py-0.5 text-xs"
                        >
                          {t("legal.settings.assignAction")}
                        </button>
                        <button
                          type="button"
                          onClick={() => applyAssignment(row, "self_assign")}
                          className="rounded-lg border border-input px-2 py-0.5 text-xs"
                        >
                          {t("legal.settings.selfAssignAction")}
                        </button>
                        {!row.assigneeUserId && canQuickAssign(assignmentAutomationPolicy, row) && (suggestionsByResolution[row.resolutionId] ?? []).slice(0, 2).map((sug) => (
                          <button
                            key={sug.assigneeUserId}
                            type="button"
                            onClick={() => applyAssignmentFromSuggestion(row, sug, routingHintsByResolution[row.resolutionId] ? "routing" : "suggestion")}
                            disabled={pending}
                            className="rounded-lg border border-[var(--status-ok-border)] px-2 py-0.5 text-xs text-[var(--status-ok-fg)] disabled:opacity-50"
                            title={t(`legal.settings.suggestionReason.${sug.reasonLabel}`)}
                          >
                            {sug.assigneeName}
                          </button>
                        ))}
                        {row.assigneeUserId && (
                          <button
                            type="button"
                            onClick={() => applyAssignment(row, "unassign")}
                            className="rounded-lg border border-input px-2 py-0.5 text-xs"
                          >
                            {t("legal.settings.unassignAction")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-[var(--shell-text-secondary)]">
          <span>
            {t("legal.settings.governanceQueuePageInfo")
              .replace("{page}", String(pageInfo.page))
              .replace("{pages}", String(pageInfo.pageCount))
              .replace("{total}", String(pageInfo.totalCount))}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!pageInfo.hasPreviousPage || pending}
              onClick={() => fetchQueue(sort, pageInfo.page - 1, pageInfo.pageSize)}
              className="rounded-lg border border-input px-2 py-1 disabled:opacity-50"
            >
              {t("legal.settings.governanceQueuePrev")}
            </button>
            <button
              type="button"
              disabled={!pageInfo.hasNextPage || pending}
              onClick={() => fetchQueue(sort, pageInfo.page + 1, pageInfo.pageSize)}
              className="rounded-lg border border-input px-2 py-1 disabled:opacity-50"
            >
              {t("legal.settings.governanceQueueNext")}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
