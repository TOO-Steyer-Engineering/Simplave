"use client";

import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { useT } from "@/i18n/useT";

type Props = {
  filtersActive: boolean;
  statusFilter: string;
  statusLabels: Record<string, string>;
  onStatusFilterChange: (value: string) => void;
  customerFilter?: string;
  onCustomerFilterChange?: (value: string) => void;
  idFilter?: string;
  onIdFilterChange?: (value: string) => void;
};

export function FinanceDocumentScopePopover({
  filtersActive,
  statusFilter,
  statusLabels,
  onStatusFilterChange,
  customerFilter,
  onCustomerFilterChange,
  idFilter,
  onIdFilterChange,
}: Props) {
  const t = useT();
  const scopeLabel = t("finance.documentsHub.documentListFiltersTitle");

  return (
    <ListBrowseFiltersPopover
      title={scopeLabel}
      intro={t("finance.documentsHub.documentListFiltersIntro")}
      filtersActive={filtersActive}
      fields={[
        {
          id: "status",
          label: t("common.status"),
          value: statusFilter,
          onChange: onStatusFilterChange,
          options: [
            { value: "", label: t("projects.list.statusAll") },
            ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
          ],
        },
        ...(onCustomerFilterChange
          ? [
              {
                type: "text" as const,
                id: "customer",
                label: t("common.name"),
                value: customerFilter ?? "",
                onChange: onCustomerFilterChange,
                placeholder: t("finance.documentsHub.documentListCustomerPlaceholder"),
              },
            ]
          : []),
        ...(onIdFilterChange
          ? [
              {
                type: "text" as const,
                id: "document-number",
                label: t("common.id"),
                value: idFilter ?? "",
                onChange: onIdFilterChange,
              },
            ]
          : []),
      ]}
    />
  );
}
