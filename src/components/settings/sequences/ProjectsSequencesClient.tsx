"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useCallback, useMemo, useState } from "react";
import { useT } from "@/i18n/useT";
import {
  useAreaCreateActionBridge,
  useRegisterAreaCreateActions,
} from "@/components/shell/AreaCreateContext";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { SequencesBrowseTable, type SequenceBrowseColumnId } from "./SequencesBrowseTable";
import { SEQUENCE_CREATE_ACTION } from "./sequence-area-create";
import { useSequencesBrowseFilters } from "./use-sequences-browse-filters";
import { useSequencesBrowseLayout } from "./use-sequences-browse-layout";
import { SequenceCreateDialog } from "./SequenceCreateDialog";
import { SequenceFormDialog } from "./SequenceFormDialog";
import { SequenceViewDialog } from "./SequenceViewDialog";
import type {
  SequenceFormInitial,
  SequenceRow,
  SiteOption,
} from "@/lib/sequences/sequence-form-types";

type SearchState = { ok?: string; error?: string };

type Props = {
  sequences: SequenceRow[];
  sequenceViewById: Record<string, SequenceFormInitial>;
  scope: { mode: string } | null;
  sites: SiteOption[];
  canConfigure: boolean;
  searchParams: SearchState;
};

export function ProjectsSequencesClient({
  sequences,
  sequenceViewById,
  scope,
  sites,
  canConfigure,
  searchParams,
}: Props) {
  const t = useT();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [createOpen, setCreateOpen] = useState(false);
  const [sequenceView, setSequenceView] = useState<SequenceFormInitial | null>(null);
  const [sequenceEdit, setSequenceEdit] = useState<SequenceFormInitial | null>(null);

  useRegisterAreaCreateActions(canConfigure ? [SEQUENCE_CREATE_ACTION] : []);
  const openCreate = useCallback(() => setCreateOpen(true), []);
  useAreaCreateActionBridge(SEQUENCE_CREATE_ACTION.id, openCreate);

  const tableLayout = useSequencesBrowseLayout("easy-erp:projects-sequences");

  const { filtered: statusAndSortFiltered, headerControls, filtersActive, resetFilters } =
    useSequencesBrowseFilters(sequences);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return statusAndSortFiltered;
    return statusAndSortFiltered.filter((seq) => {
      const view = sequenceViewById[seq.id];
      const typeLbl = t(`sequencesTypes.${seq.type}`);
      return [
        seq.name,
        seq.id,
        seq.type,
        typeLbl,
        seq.format_prefix,
        seq.format_infix,
        view?.description,
      ].some((field) => field?.toLowerCase().includes(q));
    });
  }, [statusAndSortFiltered, sequenceViewById, query, t]);

  const browseFiltersActive = filtersActive || query.trim() !== "";

  function resetBrowseFilters() {
    resetFilters();
    clearListSearchQuery();
  }

  const flashOk =
    searchParams.ok === "created"
      ? t("financeSequences.savedCreated")
      : searchParams.ok === "updated"
        ? t("financeSequences.savedUpdated")
        : null;

  const flashError = searchParams.error
    ? searchParams.error === "forbidden"
      ? t("financeSequences.errorForbidden")
      : searchParams.error === "name_required"
        ? t("financeSequences.errorNameRequired")
        : searchParams.error === "invalid_type"
          ? t("financeSequences.errorInvalidType")
          : decodeURIComponent(searchParams.error)
    : null;

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("nav.projectsSequences")}
        searchId="projects-sequences-search"
        searchValue={query}
        onSearchChange={() => {}}
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={tableLayout.toggleableColumns}
            visibility={tableLayout.visibility}
            onVisibilityChange={(id, visible) =>
              tableLayout.setColumnVisible(id as SequenceBrowseColumnId, visible)
            }
          />
        }
      />

      {flashOk ? (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {flashOk}
        </div>
      ) : null}

      {flashError ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {flashError}
        </div>
      ) : null}

      <ListBrowseTableSlot>
        <SequencesBrowseTable
          sequences={filtered}
          sequenceViewById={sequenceViewById}
          emptyMessage={t("common.noData")}
          onOpenView={setSequenceView}
          headerControls={headerControls}
          layout={tableLayout}
        />
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("financeSequences.title")}
      </div>

      {canConfigure ? (
        <SequenceCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          sites={sites}
          scopeMode={scope?.mode ?? null}
          module="projects"
        />
      ) : null}

      <SequenceViewDialog
        open={sequenceView !== null}
        onOpenChange={(open) => {
          if (!open) setSequenceView(null);
        }}
        sequence={sequenceView}
        canConfigure={canConfigure}
        onEdit={
          canConfigure && sequenceView
            ? () => {
                setSequenceEdit(sequenceView);
                setSequenceView(null);
              }
            : undefined
        }
      />

      {canConfigure ? (
        <SequenceFormDialog
          open={sequenceEdit !== null}
          onOpenChange={(open) => {
            if (!open) setSequenceEdit(null);
          }}
          sequence={sequenceEdit}
          sites={sites}
          scopeMode={scope?.mode ?? null}
          module="projects"
        />
      ) : null}
    </ListBrowsePageFrame>
  );
}
