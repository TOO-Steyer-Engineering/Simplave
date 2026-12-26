"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { HrAuditBrowseTable, type HrAuditBrowseRow } from "@/components/hr/HrAuditBrowseTable";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { BackButton } from "@/components/ui/back-button";
import { buttonClasses } from "@/components/ui/button-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useT } from "@/i18n/useT";
import { hrAuditFieldLabel } from "@/lib/hr/audit-field-label";
import { personalHubHref } from "@/lib/nav/module-hub-tabs";
import {
  AUDIT_LIST_PATH,
  auditCsvExportUrl,
  auditListFiltersActive,
  auditListUrl,
  type AuditListUrlParams,
} from "./audit-list-url";

type EmployeeBasic = {
  id: string;
  first_name: string;
  last_name: string;
};

type Props = {
  logs: HrAuditBrowseRow[];
  totalCount: number;
  page: number;
  totalPages: number;
  employees: EmployeeBasic[];
  employeeMap: Record<string, string>;
  userMap: Record<string, string>;
  filters: AuditListUrlParams;
};

export function HrAuditListClient({
  logs,
  totalCount,
  page,
  totalPages,
  employees,
  employeeMap,
  userMap,
  filters,
}: Props) {
  const t = useT();
  const router = useRouter();

  const filtersActive = auditListFiltersActive(filters);

  const getEntityTypeLabel = useCallback(
    (type: string) => {
      switch (type) {
        case "employee":
          return t("dashboard.personnel.hrCore.audit.scopes.masterData");
        case "employment":
          return t("dashboard.personnel.hrCore.audit.scopes.employment");
        case "document":
          return t("dashboard.personnel.hrCore.audit.scopes.documents");
        default:
          return type;
      }
    },
    [t],
  );

  const getFieldLabel = useCallback((field: string) => hrAuditFieldLabel(field, t), [t]);

  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: `${e.first_name} ${e.last_name}`,
      })),
    [employees],
  );

  const entityTypeOptions = useMemo(
    () => [
      { value: "employee", label: t("dashboard.personnel.hrCore.audit.scopes.masterData") },
      { value: "employment", label: t("dashboard.personnel.hrCore.audit.scopes.employment") },
      { value: "document", label: t("dashboard.personnel.hrCore.audit.scopes.documents") },
    ],
    [t],
  );

  function applyFilters(patch: Partial<AuditListUrlParams>) {
    router.replace(
      auditListUrl({
        employee: patch.employee ?? filters.employee,
        entity_type: patch.entity_type ?? filters.entity_type,
        field: patch.field ?? filters.field,
        from: patch.from ?? filters.from,
        to: patch.to ?? filters.to,
        page: "1",
      }),
      { scroll: false },
    );
  }

  function resetBrowseFilters() {
    router.replace(AUDIT_LIST_PATH, { scroll: false });
  }

  function goToPage(nextPage: number) {
    router.replace(
      auditListUrl({
        ...filters,
        page: String(nextPage),
      }),
      { scroll: false },
    );
  }

  return (
    <ListBrowsePageFrame>
      <header className="flex h-9 min-h-9 shrink-0 items-center gap-3 px-2">
        <BackButton
          aria-label={t("dashboard.personnel.hrCore.audit.backToHr")}
          onClick={() => router.push(personalHubHref("overview"))}
        />
      </header>
      <ListBrowsePageHeader
        title={t("dashboard.personnel.hrCore.audit.title")}
        searchValue=""
        onSearchChange={() => {}}
        showSearch={false}
        filtersActive={filtersActive}
        onResetFilters={resetBrowseFilters}
        exportActions={
          <Link
            href={auditCsvExportUrl(filters)}
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            {t("dashboard.personnel.hrCore.audit.csvExport")}
          </Link>
        }
      />

      <ListBrowseTableSlot>
        <HrAuditBrowseTable
          logs={logs}
          emptyMessage={t("dashboard.personnel.hrCore.audit.empty")}
          employeeMap={employeeMap}
          userMap={userMap}
          getEntityTypeLabel={getEntityTypeLabel}
          getFieldLabel={getFieldLabel}
          headerControls={{
            employee: filters.employee ?? "",
            entityType: filters.entity_type ?? "",
            field: filters.field ?? "",
            from: filters.from ?? "",
            to: filters.to ?? "",
            employeeOptions,
            entityTypeOptions,
            onEmployeeChange: (value) => applyFilters({ employee: value }),
            onEntityTypeChange: (value) => applyFilters({ entity_type: value }),
            onFieldChange: (value) => applyFilters({ field: value }),
            onFromChange: (value) => applyFilters({ from: value }),
            onToChange: (value) => applyFilters({ to: value }),
          }}
        />
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {t("dashboard.personnel.hrCore.audit.results", { count: totalCount })}
          </span>
          {totalPages > 1 ? (
            <div className="flex items-center gap-2 text-sm">
              {page > 1 ? (
                <button type="button" className="ui-link" onClick={() => goToPage(page - 1)}>
                  {t("dashboard.personnel.hrCore.audit.prev")}
                </button>
              ) : null}
              <span className="text-muted-foreground">
                {t("dashboard.personnel.hrCore.audit.pageOf", { page, total: totalPages })}
              </span>
              {page < totalPages ? (
                <button type="button" className="ui-link" onClick={() => goToPage(page + 1)}>
                  {t("dashboard.personnel.hrCore.audit.next")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </ListBrowsePageFrame>
  );
}
