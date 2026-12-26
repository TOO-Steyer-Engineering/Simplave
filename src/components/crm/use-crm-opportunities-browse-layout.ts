"use client";

import { useMemo } from "react";
import {
  CRM_OPPORTUNITIES_BROWSE_STORAGE_KEY,
  CRM_OPPORTUNITIES_COL_MIN_WIDTHS,
  CRM_OPPORTUNITIES_COL_WIDTHS,
  type CrmOpportunitiesColumnId,
} from "@/lib/crm/crm-opportunities-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useCrmOpportunitiesBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "name" as CrmOpportunitiesColumnId,
          defaultWidth: CRM_OPPORTUNITIES_COL_WIDTHS.name,
          minWidth: CRM_OPPORTUNITIES_COL_MIN_WIDTHS.name,
          hideable: false,
          label: t("common.name"),
        },
        {
          id: "lead" as CrmOpportunitiesColumnId,
          defaultWidth: CRM_OPPORTUNITIES_COL_WIDTHS.lead,
          minWidth: CRM_OPPORTUNITIES_COL_MIN_WIDTHS.lead,
          label: t("crm.opportunities.lead"),
        },
        {
          id: "stage" as CrmOpportunitiesColumnId,
          defaultWidth: CRM_OPPORTUNITIES_COL_WIDTHS.stage,
          minWidth: CRM_OPPORTUNITIES_COL_MIN_WIDTHS.stage,
          label: t("crm.leads.stage"),
        },
        {
          id: "value" as CrmOpportunitiesColumnId,
          defaultWidth: CRM_OPPORTUNITIES_COL_WIDTHS.value,
          minWidth: CRM_OPPORTUNITIES_COL_MIN_WIDTHS.value,
          label: t("crm.opportunities.value"),
        },
        {
          id: "probability" as CrmOpportunitiesColumnId,
          defaultWidth: CRM_OPPORTUNITIES_COL_WIDTHS.probability,
          minWidth: CRM_OPPORTUNITIES_COL_MIN_WIDTHS.probability,
          label: t("crm.opportunities.probability"),
        },
        {
          id: "status" as CrmOpportunitiesColumnId,
          defaultWidth: CRM_OPPORTUNITIES_COL_WIDTHS.status,
          minWidth: CRM_OPPORTUNITIES_COL_MIN_WIDTHS.status,
          label: t("common.status"),
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: CRM_OPPORTUNITIES_BROWSE_STORAGE_KEY, columns });
}

export type { CrmOpportunitiesColumnId };
