"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { LIST_BROWSE_PAGE_FRAME_CLASS } from "@/lib/ui/list-table-patterns";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { useI18n } from "@/i18n/I18nProvider";
import { useEasyWorkflowsBrowseLayout } from "@/lib/settings/use-easy-workflows-browse-layout";
import {
  EASY_WORKFLOW_TRIGGER_EVENTS,
  EASY_WORKFLOWS_DEFAULT_FILTERS,
  easyWorkflowsBrowseFiltersActive,
  filterEasyWorkflowRows,
  type EasyWorkflowsBrowseFilters,
} from "@/lib/settings/use-automations-browse-filters";
import type { EasyWorkflowDefinition } from "@/lib/automations/easy-flow-compiler";
import { Routes } from "@/lib/routes";
import {
  deleteEasyWorkflowAction,
  listAutomationTenantsAction,
  listEasyWorkflowsAction,
  saveEasyWorkflowAction,
  setEasyWorkflowEnabledAction,
  type EasyWorkflowListItem,
} from "./easy-actions";
import {
  EasyWorkflowEditorDialog,
  emptyEasyWorkflowEditor,
  type EasyWorkflowEditorState,
} from "./EasyWorkflowEditorDialog";
import {
  EasyWorkflowsBrowseTable,
  type EasyWorkflowsBrowseColumnId,
} from "./EasyWorkflowsBrowseTable";

const AT = "automations.easy";

export function EasyWorkflowsSection({ engineRunning }: { engineRunning: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [workflows, setWorkflows] = React.useState<EasyWorkflowListItem[]>([]);
  const [tenants, setTenants] = React.useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const [editor, setEditor] = React.useState<EasyWorkflowEditorState | null>(null);
  const search = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseFilters, setBrowseFilters] = useState<EasyWorkflowsBrowseFilters>(
    EASY_WORKFLOWS_DEFAULT_FILTERS,
  );
  const tableLayout = useEasyWorkflowsBrowseLayout();
  const createFromQueryHandled = useRef(false);

  const allLabel = t("projects.list.statusAll");

  const filteredWorkflows = useMemo(
    () =>
      filterEasyWorkflowRows(workflows, search, browseFilters, (event) =>
        t(`${AT}.events.${event}`),
      ),
    [workflows, search, browseFilters, t],
  );

  const browseFiltersActive = easyWorkflowsBrowseFiltersActive(browseFilters, search);

  const triggerFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      ...EASY_WORKFLOW_TRIGGER_EVENTS.map((ev) => ({
        value: ev,
        label: t(`${AT}.events.${ev}`),
      })),
    ],
    [allLabel, t],
  );

  const modeFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "easy", label: t(`${AT}.modeEasy`) },
      { value: "advanced", label: t(`${AT}.modeAdvanced`) },
    ],
    [allLabel, t],
  );

  const enabledFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "active", label: t("common.active") },
      { value: "inactive", label: t("common.inactive") },
    ],
    [allLabel, t],
  );

  const lastRunStatusFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "success", label: t("automations.runs.status.success") },
      { value: "error", label: t("automations.runs.status.error") },
      { value: "running", label: t("automations.runs.status.running") },
      { value: "none", label: t("common.noData") },
    ],
    [allLabel, t],
  );

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseFilters(EASY_WORKFLOWS_DEFAULT_FILTERS);
  }

  const load = React.useCallback(async () => {
    setLoading(true);
    const [wfRes, tenantsRes] = await Promise.all([
      listEasyWorkflowsAction(),
      listAutomationTenantsAction(),
    ]);
    if (wfRes.ok) setWorkflows(wfRes.workflows);
    if (tenantsRes.ok) setTenants(tenantsRes.tenants);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  function showBanner(type: "ok" | "error", msg: string) {
    setBanner({ type, msg });
    setTimeout(() => setBanner(null), 4000);
  }

  const openNew = useCallback(() => {
    if (!engineRunning || busy) return;
    const state = emptyEasyWorkflowEditor();
    if (tenants.length === 1) state.tenantId = tenants[0].id;
    setEditor(state);
  }, [busy, engineRunning, tenants]);

  useAreaCreateActionBridge("automations.workflow", openNew);

  useEffect(() => {
    if (searchParams.get("create") !== "1") {
      createFromQueryHandled.current = false;
      return;
    }
    if (loading || createFromQueryHandled.current) return;
    createFromQueryHandled.current = true;
    openNew();
    router.replace(Routes.settings.integrations.automations);
  }, [loading, openNew, router, searchParams]);

  function openEdit(wf: EasyWorkflowListItem) {
    const def = wf.definition;
    setEditor({
      id: wf.id,
      name: wf.name,
      description: wf.description ?? "",
      event: def.trigger?.event ?? "orderCreated",
      tenantId: def.trigger?.tenantId ?? "",
      conditionEnabled: Boolean(def.condition),
      condition: def.condition ?? { field: "", op: "eq", value: "" },
      actions: def.actions?.length ? def.actions : [{ type: "notify", title: "" }],
      enabled: wf.enabled,
    });
  }

  async function save() {
    if (!editor) return;
    setBusy(true);
    const definition: EasyWorkflowDefinition = {
      trigger: {
        event: editor.event,
        tenantId: editor.tenantId || undefined,
      },
      condition: editor.conditionEnabled ? editor.condition : null,
      actions: editor.actions,
    };
    const res = await saveEasyWorkflowAction({
      id: editor.id,
      name: editor.name,
      description: editor.description,
      definition,
      enabled: editor.enabled,
    });
    setBusy(false);
    if (!res.ok) {
      const known = [
        "name_required",
        "invalid_trigger",
        "actions_required",
        "notify_title_required",
        "webhook_url_invalid",
        "project_required",
        "condition_field_required",
        "nodered_not_running",
        "forbidden",
      ];
      showBanner(
        "error",
        known.includes(res.error) ? t(`${AT}.errors.${res.error}`) : res.error,
      );
      return;
    }
    showBanner("ok", t(`${AT}.saved`));
    setEditor(null);
    await load();
  }

  async function toggleEnabled(wf: EasyWorkflowListItem) {
    setBusy(true);
    const res = await setEasyWorkflowEnabledAction(wf.id, !wf.enabled);
    setBusy(false);
    if (!res.ok) {
      showBanner("error", res.error === "forbidden" ? t("common.accessDenied") : res.error);
      return;
    }
    await load();
  }

  async function remove(wf: EasyWorkflowListItem) {
    if (!window.confirm(t(`${AT}.deleteConfirm`, { name: wf.name }))) return;
    setBusy(true);
    const res = await deleteEasyWorkflowAction(wf.id);
    setBusy(false);
    if (!res.ok) {
      showBanner("error", res.error);
      return;
    }
    showBanner("ok", t(`${AT}.deleted`));
    await load();
  }

  const emptyContent = (
    <p className="text-sm text-muted-foreground">
      {browseFiltersActive ? t("common.noResults") : t(`${AT}.empty`)}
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

      {!engineRunning ? (
        <div className="shrink-0 rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
          {t(`${AT}.engineStoppedHint`)}
        </div>
      ) : null}

      <ListBrowsePageHeader
        showTitle={false}
        searchId="easy-workflows-search"
        searchValue={search}
        onSearchChange={() => {}}
        searchPlaceholder={`${t("common.search")}…`}
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={tableLayout.toggleableColumns}
            visibility={tableLayout.visibility}
            onVisibilityChange={(id, visible) =>
              tableLayout.setColumnVisible(id as EasyWorkflowsBrowseColumnId, visible)
            }
          />
        }
      />

      <ListBrowseTableSlot>
        {loading ? (
          <TableSkeleton rows={6} columns={4} />
        ) : (
          <EasyWorkflowsBrowseTable
            workflows={filteredWorkflows}
            emptyContent={emptyContent}
            layout={tableLayout}
            busy={busy}
            search={search}
            onSearchChange={() => {}}
            triggerFilter={browseFilters.trigger}
            triggerFilterOptions={triggerFilterOptions}
            onTriggerFilterChange={(v) => setBrowseFilters((f) => ({ ...f, trigger: v }))}
            modeFilter={browseFilters.mode}
            modeFilterOptions={modeFilterOptions}
            onModeFilterChange={(v) => setBrowseFilters((f) => ({ ...f, mode: v }))}
            enabledFilter={browseFilters.enabled}
            enabledFilterOptions={enabledFilterOptions}
            onEnabledFilterChange={(v) => setBrowseFilters((f) => ({ ...f, enabled: v }))}
            lastRunStatusFilter={browseFilters.lastRunStatus}
            lastRunStatusFilterOptions={lastRunStatusFilterOptions}
            onLastRunStatusFilterChange={(v) =>
              setBrowseFilters((f) => ({ ...f, lastRunStatus: v }))
            }
            onEdit={openEdit}
            onToggleEnabled={toggleEnabled}
            onRemove={remove}
          />
        )}
      </ListBrowseTableSlot>

      <div className={`${LIST_TABLE_COUNT_FOOTER_CLASS} mt-auto shrink-0`}>
        {filteredWorkflows.length} {t("automations.tabs.workflows")}
      </div>
      {editor ? (
        <EasyWorkflowEditorDialog
          open
          onOpenChange={(next) => {
            if (!next) setEditor(null);
          }}
          editor={editor}
          onEditorChange={setEditor}
          tenants={tenants}
          busy={busy}
          onSave={() => {
            void save();
          }}
        />
      ) : null}
    </div>
  );
}
