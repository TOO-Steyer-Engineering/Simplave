"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { AppTableHead } from "@/components/ui/app-table";
import {
  FinanceContactChannelsColumnHead,
} from "@/components/finance/FinancePartyListCells";
import { useT } from "@/i18n/useT";
import type { FinanceContactsQueryState } from "@/lib/finance/finance-contacts-client-query";
import {
  useFinanceContactListLayout,
  type FinanceContactBrowseColumnId,
} from "@/lib/finance/use-finance-contact-list-layout";

type Layout = ReturnType<typeof useFinanceContactListLayout>;

type Props = {
  layout: Layout;
  resize: (id: FinanceContactBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) => void;
  sort: string;
  order: string;
  onSort: (column: string, order: "asc" | "desc") => void;
  onClearSort: () => void;
  browseQuery: FinanceContactsQueryState;
  onPartyTypeChange: (value: string) => void;
  partyTypeFilterOptions: { value: string; label: string }[];
  nameFilterOptions: { value: string; label: string }[];
  onNameFilterChange: (value: string) => void;
  linkedCompanyFilterOptions: { value: string; label: string }[];
  onLinkedCompanyFilterChange: (value: string) => void;
};

export function FinanceContactBrowseTableHeader({
  layout,
  resize,
  sort,
  order,
  onSort,
  onClearSort,
  browseQuery,
  onPartyTypeChange,
  partyTypeFilterOptions,
  nameFilterOptions,
  onNameFilterChange,
  linkedCompanyFilterOptions,
  onLinkedCompanyFilterChange,
}: Props) {
  const t = useT();
  const sortOrder = order === "desc" ? "desc" : "asc";

  return (
    <>
      {layout.isColumnVisible("id") ? (
        <AppTableHead onResizeStart={resize("id")}>
          <AppTableColumnHeader
            title={t("common.id")}
            sortActive={sort === "id"}
            sortOrder={sortOrder}
            onSortAsc={() => onSort("id", "asc")}
            onSortDesc={() => onSort("id", "desc")}
            onClearSort={onClearSort}
          />
        </AppTableHead>
      ) : null}
      <AppTableHead onResizeStart={resize("name")}>
        <AppTableColumnHeader
          title={t("common.name")}
          sortActive={sort === "name"}
          sortOrder={sortOrder}
          onSortAsc={() => onSort("name", "asc")}
          onSortDesc={() => onSort("name", "desc")}
          onClearSort={onClearSort}
          filterValue={browseQuery.filter_name}
          filterActive={Boolean(browseQuery.filter_name)}
          filterOptions={nameFilterOptions}
          onFilterChange={onNameFilterChange}
          menuContentClassName="max-h-64 overflow-y-auto"
        />
      </AppTableHead>
      {layout.isColumnVisible("primary") ? (
        <AppTableHead onResizeStart={resize("primary")}>
          {t("financeContacts.primaryBadge")}
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("partyType") ? (
        <AppTableHead onResizeStart={resize("partyType")}>
          <AppTableColumnHeader
            title={t("financeContacts.partyType")}
            sortable={false}
            filterValue={browseQuery.partyType}
            filterActive={Boolean(browseQuery.partyType)}
            filterOptions={partyTypeFilterOptions}
            onFilterChange={onPartyTypeChange}
          />
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("channels") ? (
        <AppTableHead onResizeStart={resize("channels")}>
          <FinanceContactChannelsColumnHead label={t("financeContacts.contactChannels")} />
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("role") ? (
        <AppTableHead onResizeStart={resize("role")}>
          <AppTableColumnHeader
            title={t("financeCustomers.contactRole")}
            sortActive={sort === "role"}
            sortOrder={sortOrder}
            onSortAsc={() => onSort("role", "asc")}
            onSortDesc={() => onSort("role", "desc")}
            onClearSort={onClearSort}
          />
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("linkedCompany") ? (
        <AppTableHead onResizeStart={resize("linkedCompany")}>
          <AppTableColumnHeader
            title={t("financeContacts.linkedCompany")}
            sortActive={sort === "linkedCompany"}
            sortOrder={sortOrder}
            onSortAsc={() => onSort("linkedCompany", "asc")}
            onSortDesc={() => onSort("linkedCompany", "desc")}
            onClearSort={onClearSort}
            filterValue={browseQuery.filter_linkedCompany}
            filterActive={Boolean(browseQuery.filter_linkedCompany)}
            filterOptions={linkedCompanyFilterOptions}
            onFilterChange={onLinkedCompanyFilterChange}
            menuContentClassName="max-h-64 overflow-y-auto"
          />
        </AppTableHead>
      ) : null}
    </>
  );
}
