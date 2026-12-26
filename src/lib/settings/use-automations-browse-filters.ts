"use client";

import { useMemo } from "react";
import type { EasyWorkflowListItem, WorkflowRunListItem } from "@/app/(main)/settings/integrations/automations/easy-actions";
import type { EasyTriggerEvent } from "@/lib/automations/easy-flow-compiler";

export const EASY_WORKFLOW_TRIGGER_EVENTS: EasyTriggerEvent[] = [
  "orderCreated",
  "invoicePaid",
  "stockLow",
  "crmLeadCreated",
  "ticketClosed",
  "invoiceOverdue",
  "paymentReceived",
  "customerCreated",
  "milestoneDue",
  "leaveSubmitted",
];

export type EasyWorkflowsBrowseFilters = {
  trigger: string;
  mode: string;
  enabled: string;
  lastRunStatus: string;
};

export const EASY_WORKFLOWS_DEFAULT_FILTERS: EasyWorkflowsBrowseFilters = {
  trigger: "",
  mode: "",
  enabled: "",
  lastRunStatus: "",
};

export function easyWorkflowsBrowseFiltersActive(
  filters: EasyWorkflowsBrowseFilters,
  search: string,
): boolean {
  return Boolean(
    filters.trigger ||
      filters.mode ||
      filters.enabled ||
      filters.lastRunStatus ||
      search.trim(),
  );
}

export function filterEasyWorkflowRows(
  workflows: EasyWorkflowListItem[],
  search: string,
  filters: EasyWorkflowsBrowseFilters,
  eventLabel: (event: string) => string,
): EasyWorkflowListItem[] {
  const q = search.trim().toLowerCase();
  return workflows.filter((wf) => {
    if (filters.trigger && wf.definition?.trigger?.event !== filters.trigger) return false;
    if (filters.mode && wf.mode !== filters.mode) return false;
    if (filters.enabled === "active" && !wf.enabled) return false;
    if (filters.enabled === "inactive" && wf.enabled) return false;
    if (filters.lastRunStatus === "none" && wf.lastRun) return false;
    if (
      filters.lastRunStatus &&
      filters.lastRunStatus !== "none" &&
      wf.lastRun?.status !== filters.lastRunStatus
    ) {
      return false;
    }
    if (!q) return true;
    const event = wf.definition?.trigger?.event
      ? eventLabel(wf.definition.trigger.event).toLowerCase()
      : "";
    return [wf.name, wf.description, event].some((field) => field?.toLowerCase().includes(q));
  });
}

export type WorkflowRunsBrowseFilters = {
  workflow: string;
  event: string;
  status: string;
  started: string;
  duration: string;
  errorPresence: string;
  errorText: string;
};

export const WORKFLOW_RUNS_DEFAULT_FILTERS: WorkflowRunsBrowseFilters = {
  workflow: "",
  event: "",
  status: "",
  started: "",
  duration: "",
  errorPresence: "",
  errorText: "",
};

export function workflowRunsBrowseFiltersActive(filters: WorkflowRunsBrowseFilters): boolean {
  return Boolean(
    filters.workflow.trim() ||
      filters.event ||
      filters.status ||
      filters.started ||
      filters.duration ||
      filters.errorPresence ||
      filters.errorText.trim(),
  );
}

function workflowRunDurationBucket(ms: number | null): string {
  if (ms === null) return "unknown";
  if (ms < 1000) return "lt1s";
  if (ms <= 5000) return "1to5s";
  return "gt5s";
}

export function filterWorkflowRunRows(
  runs: WorkflowRunListItem[],
  filters: WorkflowRunsBrowseFilters,
): WorkflowRunListItem[] {
  const q = filters.workflow.trim().toLowerCase();
  const errorQ = filters.errorText.trim().toLowerCase();
  return runs.filter((run) => {
    if (filters.status && run.status !== filters.status) return false;
    if (filters.event && (run.triggerEvent ?? "") !== filters.event) return false;
    if (filters.started) {
      const day = run.startedAt.slice(0, 10);
      if (day !== filters.started) return false;
    }
    if (filters.duration && workflowRunDurationBucket(run.durationMs) !== filters.duration) {
      return false;
    }
    if (filters.errorPresence === "has" && !run.errorMessage) return false;
    if (filters.errorPresence === "none" && run.errorMessage) return false;
    if (errorQ && !(run.errorMessage ?? "").toLowerCase().includes(errorQ)) return false;
    if (q) {
      const label = (run.workflowName || run.workflowId).toLowerCase();
      if (!label.includes(q)) return false;
    }
    return true;
  });
}

export function buildWorkflowRunStartedOptions(
  runs: WorkflowRunListItem[],
  allLabel: string,
  formatDay: (isoDay: string) => string,
): { value: string; label: string }[] {
  const days = [
    ...new Set(runs.map((r) => r.startedAt.slice(0, 10)).filter(Boolean)),
  ].sort((a, b) => b.localeCompare(a));
  return [
    { value: "", label: allLabel },
    ...days.map((day) => ({ value: day, label: formatDay(day) })),
  ];
}

export function buildWorkflowRunEventOptions(
  runs: WorkflowRunListItem[],
  allLabel: string,
): { value: string; label: string }[] {
  const events = [...new Set(runs.map((r) => r.triggerEvent).filter(Boolean) as string[])].sort();
  return [{ value: "", label: allLabel }, ...events.map((e) => ({ value: e, label: e }))];
}

export function useWorkflowRunEventOptions(runs: WorkflowRunListItem[], allLabel: string) {
  return useMemo(() => buildWorkflowRunEventOptions(runs, allLabel), [runs, allLabel]);
}
