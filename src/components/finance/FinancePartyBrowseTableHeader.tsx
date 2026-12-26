"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { AppTableHead } from "@/components/ui/app-table";
import {
  FinancePartyCentralColumnHead,
} from "@/components/finance/FinancePartyListCells";
import { useT } from "@/i18n/useT";
import type { FinancePartyListQueryState } from "@/lib/finance/finance-party-list-client-query";
import {
  useFinancePartyListLayout,
  type FinancePartyBrowseColumnId,
} from "@/lib/finance/use-finance-party-list-layout";

type Layout = ReturnType<typeof useFinancePartyListLayout>;

type Props = {
  layout: Layout;
  resize: (id: FinancePartyBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) => void;
  sort: string;
  order: string;
  onSort: (column: string, order: "asc" | "desc") => void;
  onClearSort: () => void;
  browseQuery: FinancePartyListQueryState;
  onStatusChange: (value: string) => void;
  statusFilterOptions: { value: string; label: string }[];
  nameFilterOptions: { value: string; label: string }[];
  onNameFilterChange: (value: string) => void;
  vatIdFilterOptions: { value: string; label: string }[];
  onVatIdFilterChange: (value: string) => void;
  primaryContactFilterOptions: { value: string; label: string }[];
  onPrimaryContactFilterChange: (value: string) => void;
};

export function FinancePartyBrowseTableHeader({
  layout,
  resize,
  sort,
  order,
  onSort,
  onClearSort,
  browseQuery,
  onStatusChange,
  statusFilterOptions,
  nameFilterOptions,
  onNameFilterChange,
  vatIdFilterOptions,
  onVatIdFilterChange,
  primaryContactFilterOptions,
  onPrimaryContactFilterChange,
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
      {layout.isColumnVisible("central") ? (
        <AppTableHead onResizeStart={resize("central")}>
          <FinancePartyCentralColumnHead label={t("financeParty.central")} />
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("vatId") ? (
        <AppTableHead onResizeStart={resize("vatId")}>
          <AppTableColumnHeader
            title={t("financeCustomers.vatId")}
            sortActive={sort === "vatId"}
            sortOrder={sortOrder}
            onSortAsc={() => onSort("vatId", "asc")}
            onSortDesc={() => onSort("vatId", "desc")}
            onClearSort={onClearSort}
            filterValue={browseQuery.filter_vatId}
            filterActive={Boolean(browseQuery.filter_vatId)}
            filterOptions={vatIdFilterOptions}
            onFilterChange={onVatIdFilterChange}
            menuContentClassName="max-h-64 overflow-y-auto"
          />
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("primaryContact") ? (
        <AppTableHead onResizeStart={resize("primaryContact")}>
          <AppTableColumnHeader
            title={t("financeCustomers.primaryContact")}
            sortActive={sort === "primaryContact"}
            sortOrder={sortOrder}
            onSortAsc={() => onSort("primaryContact", "asc")}
            onSortDesc={() => onSort("primaryContact", "desc")}
            onClearSort={onClearSort}
            filterValue={browseQuery.filter_primaryContact}
            filterActive={Boolean(browseQuery.filter_primaryContact)}
            filterOptions={primaryContactFilterOptions}
            onFilterChange={onPrimaryContactFilterChange}
            menuContentClassName="max-h-64 overflow-y-auto"
          />
        </AppTableHead>
      ) : null}
      {layout.isColumnVisible("status") ? (
        <AppTableHead onResizeStart={resize("status")}>
          <AppTableColumnHeader
            title={t("common.status")}
            sortable={false}
            filterValue={browseQuery.status}
            filterActive={Boolean(browseQuery.status)}
            filterOptions={statusFilterOptions}
            onFilterChange={onStatusChange}
          />
        </AppTableHead>
      ) : null}
    </>
  );
}
