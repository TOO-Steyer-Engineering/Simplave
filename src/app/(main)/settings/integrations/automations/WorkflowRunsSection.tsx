"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_PAGE_FRAME_CLASS } from "@/lib/ui/list-table-patterns";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { useI18n } from "@/i18n/I18nProvider";
import type { NodeRedStatus } from "@/lib/automations/nodered.server";
import { useWorkflowRunsBrowseLayout } from "@/lib/settings/use-workflow-runs-browse-layout";
import {
  WORKFLOW_RUNS_DEFAULT_FILTERS,
  buildWorkflowRunStartedOptions,
  filterWorkflowRunRows,
  useWorkflowRunEventOptions,
  workflowRunsBrowseFiltersActive,
  type WorkflowRunsBrowseFilters,
} from "@/lib/settings/use-automations-browse-filters";
import {
  listWorkflowRunsAction,
  retryWorkflowRunAction,
  type WorkflowRunListItem,
} from "./easy-actions";
import {
  AutomationsEngineStatusBadge,
  type AutomationsEngineFeedback,
} from "./AutomationsEngineStatusBadge";
import {
  WorkflowRunsBrowseTable,
  type WorkflowRunsBrowseColumnId,
} from "./WorkflowRunsBrowseTable";

const RT = "automations.runs";

type WorkflowRunsSectionProps = {
  status: NodeRedStatus;
  pending: boolean;
  feedback: AutomationsEngineFeedback;
  onRefresh: () => void;
  onStart: () => void;
  onStop: () => void;
};

export function WorkflowRunsSection({
  status,
  pending,
  feedback,
  onRefresh,
  onStart,
  onStop,
}: WorkflowRunsSectionProps) {
  const { t, locale } = useI18n();
  const [runs, setRuns] = React.useState<WorkflowRunListItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [browseFilters, setBrowseFilters] = useState<WorkflowRunsBrowseFilters>(
    WORKFLOW_RUNS_DEFAULT_FILTERS,
  );
  const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const tableLayout = useWorkflowRunsBrowseLayout();

  const allLabel = t(`${RT}.filterAll`);

  const filtered = useMemo(
    () => filterWorkflowRunRows(runs, browseFilters),
    [runs, browseFilters],
  );

  const browseFiltersActive = workflowRunsBrowseFiltersActive(browseFilters);

  function resetBrowseFilters() {
    setBrowseFilters(WORKFLOW_RUNS_DEFAULT_FILTERS);
  }

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await listWorkflowRunsAction();
    if (res.ok) setRuns(res.runs);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function retry(run: WorkflowRunListItem) {
    setBusyId(run.id);
    const res = await retryWorkflowRunAction(run.id);
    setBusyId(null);
    setBanner(
      res.ok
        ? { type: "ok", msg: t(`${RT}.retryQueued`) }
        : { type: "error", msg: res.error === "not_retryable" ? t(`${RT}.notRetryable`) : res.error },
    );
    setTimeout(() => setBanner(null), 4000);
    if (res.ok) await load();
  }

  const errorCount = runs.filter((r) => r.status === "error").length;

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "error", label: t(`${RT}.status.error`) },
      { value: "success", label: t(`${RT}.status.success`) },
      { value: "running", label: t(`${RT}.status.running`) },
    ],
    [allLabel, t],
  );

  const eventFilterOptions = useWorkflowRunEventOptions(runs, allLabel);

  const startedFilterOptions = useMemo(
    () =>
      buildWorkflowRunStartedOptions(runs, allLabel, (isoDay) =>
        new Date(`${isoDay}T12:00:00`).toLocaleDateString(locale),
      ),
    [runs, allLabel, locale],
  );

  const durationFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "lt1s", label: t(`${RT}.filterDurationLt1s`) },
      { value: "1to5s", label: t(`${RT}.filterDuration1to5s`) },
      { value: "gt5s", label: t(`${RT}.filterDurationGt5s`) },
    ],
    [allLabel, t],
  );

  const errorPresenceFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "has", label: t(`${RT}.filterErrorHas`) },
      { value: "none", label: t(`${RT}.filterErrorNone`) },
    ],
    [allLabel, t],
  );

  const emptyContent = (
    <p className="text-sm text-muted-foreground">
      {browseFiltersActive ? t("common.noResults") : t(`${RT}.empty`)}
    </p>
  );

  return (
    <div className={LIST_BROWSE_PAGE_FRAME_CLASS}>
      {banner ? (
        <div
          className={`shrink-0 rounded-[5px] border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad"
          }`}
        >
          {banner.msg}
        </div>
      ) : null}

      <ListBrowsePageHeader
          showTitle={false}
          description={t(`${RT}.summary`, { count: runs.length, errors: errorCount })}
          searchValue=""
          onSearchChange={() => {}}
          grow={false}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          trailing={
            <>
              <AutomationsEngineStatusBadge
                status={status}
                pending={pending}
                feedback={feedback}
                onRefresh={onRefresh}
                onStart={onStart}
                onStop={onStop}
              />
              <Button variant="outline" size="sm" onClick={load} disabled={loading}>
                {t("automations.action.refresh")}
              </Button>
            </>
          }
          toolbarEnd={
            <ListTableColumnVisibility
              columns={tableLayout.toggleableColumns}
              visibility={tableLayout.visibility}
              onVisibilityChange={(id, visible) =>
                tableLayout.setColumnVisible(id as WorkflowRunsBrowseColumnId, visible)
              }
            />
          }
        />

        <ListBrowseTableSlot>
          {loading ? (
            <TableSkeleton rows={6} columns={5} />
          ) : (
            <WorkflowRunsBrowseTable
              runs={filtered}
              emptyContent={emptyContent}
              layout={tableLayout}
              workflowFilter={browseFilters.workflow}
              onWorkflowFilterChange={(v) => setBrowseFilters((f) => ({ ...f, workflow: v }))}
              eventFilter={browseFilters.event}
              eventFilterOptions={eventFilterOptions}
              onEventFilterChange={(v) => setBrowseFilters((f) => ({ ...f, event: v }))}
              statusFilter={browseFilters.status}
              statusFilterOptions={statusFilterOptions}
              onStatusFilterChange={(v) => setBrowseFilters((f) => ({ ...f, status: v }))}
              startedFilter={browseFilters.started}
              startedFilterOptions={startedFilterOptions}
              onStartedFilterChange={(v) => setBrowseFilters((f) => ({ ...f, started: v }))}
              durationFilter={browseFilters.duration}
              durationFilterOptions={durationFilterOptions}
              onDurationFilterChange={(v) => setBrowseFilters((f) => ({ ...f, duration: v }))}
              errorPresenceFilter={browseFilters.errorPresence}
              errorPresenceFilterOptions={errorPresenceFilterOptions}
              onErrorPresenceFilterChange={(v) =>
                setBrowseFilters((f) => ({ ...f, errorPresence: v }))
              }
              errorTextFilter={browseFilters.errorText}
              onErrorTextFilterChange={(v) => setBrowseFilters((f) => ({ ...f, errorText: v }))}
              busyId={busyId}
              onRetry={retry}
            />
          )}
        </ListBrowseTableSlot>

        <div className={`${LIST_TABLE_COUNT_FOOTER_CLASS} mt-auto shrink-0`}>
          {filtered.length} {t("automations.tabs.runs")}
        </div>
    </div>
  );
}
