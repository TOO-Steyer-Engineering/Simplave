"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import { createHrCoreProject } from "./actions";
import { HrCoreProjectsBrowseTable } from "./HrCoreProjectsBrowseTable";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import type { HrCoreProjectRow } from "./types";
import { HR_CORE_PROJECTS_BASE } from "./types";

type Props = {
  projects: HrCoreProjectRow[];
  hoursMap: Record<string, number>;
  feedback?: { ok?: string; error?: string };
};

export function HrCoreProjectsListClient({ projects, hoursMap, feedback }: Props) {
  const t = useT();
  const BASE = HR_CORE_PROJECTS_BASE;

  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      { value: "ACTIVE", label: t(`${BASE}.filters.active`) },
      { value: "COMPLETED", label: t(`${BASE}.filters.completed`) },
      { value: "ON_HOLD", label: t(`${BASE}.filters.paused`) },
      { value: "CANCELLED", label: t(`${BASE}.filters.cancelled`) },
    ],
    [t, BASE],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [p.code, p.name, p.customer_name, p.description].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [projects, query, statusFilter]);

  const browseFiltersActive = Boolean(query.trim() || statusFilter);

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setStatusFilter("");
  };

  const activeProjects = projects.filter((p) => p.status === "ACTIVE");
  const totalBookedHours = Object.values(hoursMap).reduce((a, b) => a + b, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {feedback?.ok ? (
        <div className="shrink-0 rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {feedback.ok === "created" && "Projekt erstellt."}
          {feedback.ok === "updated" && "Projekt aktualisiert."}
        </div>
      ) : null}
      {feedback?.error ? (
        <div className="shrink-0 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {decodeURIComponent(feedback.error)}
        </div>
      ) : null}

      <div className="grid shrink-0 grid-cols-1 gap-4 md:grid-cols-3">
        <div className="ui-section p-5">
          <div className="text-sm text-[var(--shell-text-muted)]">
            {t(`${BASE}.stats.activeProjects`)}
          </div>
          <div className="mt-1 text-3xl font-semibold text-[var(--status-ok-fg)]">{activeProjects.length}</div>
        </div>
        <div className="ui-section p-5">
          <div className="text-sm text-[var(--shell-text-muted)]">
            {t(`${BASE}.stats.bookedHoursTotal`)}
          </div>
          <div className="mt-1 text-3xl font-semibold text-company-primary">
            {totalBookedHours.toFixed(0)} Std.
          </div>
        </div>
        <div className="ui-section p-5">
          <div className="text-sm text-[var(--shell-text-muted)]">{t(`${BASE}.stats.total`)}</div>
          <div className="mt-1 text-3xl font-semibold text-[var(--shell-text-secondary)]">
            {projects.length}
          </div>
        </div>
      </div>

      <ListBrowsePageFrame>
        <ListBrowsePageHeader
          title={t(`${BASE}.list.title`)}
          description={t(`${BASE}.subtitle`)}
          searchId="hr-core-projects-search"
          searchValue={query}
          onSearchChange={() => {}}
          searchPlaceholder={`${t(`${BASE}.table.code`)}, ${t("common.name")}…`}
          grow={false}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          trailing={
            <BrowseHeaderPrimaryButton
              onClick={() => setCreateOpen((open) => !open)}
              label={t(`${BASE}.create.button`)}
              shortLabel={t("common.createShort")}
            />
          }
        />

        {createOpen ? (
          <div className="ui-section shrink-0 p-5">
            <h2 className="mb-4 font-medium">{t(`${BASE}.create.title`)}</h2>
            <form action={createHrCoreProject} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.codeLabelOptional`)}</div>
                  <Input
                    type="text"
                    name="code"
                    className="w-full"
                    placeholder={t(`${BASE}.form.codePlaceholder`)}
                  />
                </label>
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.nameLabelRequired`)}</div>
                  <Input
                    type="text"
                    name="name"
                    required
                    className="w-full"
                    placeholder={t(`${BASE}.form.namePlaceholder`)}
                  />
                </label>
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.customerLabel`)}</div>
                  <Input type="text" name="customer_name" className="w-full" />
                </label>
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.budgetHoursLabel`)}</div>
                  <Input type="number" name="budget_hours" step="0.5" className="w-full" />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.startDateLabel`)}</div>
                  <DatePicker className="w-full" name="start_date" />
                </label>
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.endDateLabel`)}</div>
                  <DatePicker className="w-full" name="end_date" />
                </label>
                <label className="text-sm">
                  <div className="mb-1 font-medium">{t(`${BASE}.form.statusLabel`)}</div>
                  <NativeSelect name="status" defaultValue="ACTIVE" className="w-full">
                    <option value="ACTIVE">{t(`${BASE}.filters.active`)}</option>
                    <option value="ON_HOLD">{t(`${BASE}.filters.paused`)}</option>
                  </NativeSelect>
                </label>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    name="is_billable"
                    defaultChecked
                    className="size-4 rounded-[5px] border border-input"
                  />
                  <span>{t(`${BASE}.form.billableLabel`)}</span>
                </label>
              </div>
              <label className="block text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.descriptionLabel`)}</div>
                <Input type="text" name="description" className="w-full" />
              </label>
              <div className="flex gap-2">
                <Button variant="default" size="sm" type="submit">
                  {t(`${BASE}.create.button`)}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setCreateOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          </div>
        ) : null}

        <ListBrowseTableSlot>
          <HrCoreProjectsBrowseTable
            projects={filtered}
            hoursMap={hoursMap}
            emptyMessage={t(`${BASE}.list.empty`)}
            statusFilter={statusFilter}
            statusFilterOptions={statusFilterOptions}
            onStatusFilterChange={setStatusFilter}
          />
        </ListBrowseTableSlot>

        <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
          {filtered.length} / {projects.length}
        </div>
      </ListBrowsePageFrame>
    </div>
  );
}
