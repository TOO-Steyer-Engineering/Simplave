"use client";

import { useMemo } from "react";
import {
  CRM_LEADS_BROWSE_STORAGE_KEY,
  CRM_LEADS_COL_MIN_WIDTHS,
  CRM_LEADS_COL_WIDTHS,
  type CrmLeadsColumnId,
} from "@/lib/crm/crm-leads-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useCrmLeadsBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "id" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.id,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.id,
          label: t("common.id"),
        },
        {
          id: "company" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.company,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.company,
          hideable: false,
          label: t("crm.leads.company"),
        },
        {
          id: "contact" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.contact,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.contact,
          label: t("crm.leads.contact"),
        },
        {
          id: "stage" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.stage,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.stage,
          label: t("crm.leads.stage"),
        },
        {
          id: "source" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.source,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.source,
          label: t("crm.leads.source"),
        },
        {
          id: "score" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.score,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.score,
          label: t("crm.leads.score"),
        },
        {
          id: "status" as CrmLeadsColumnId,
          defaultWidth: CRM_LEADS_COL_WIDTHS.status,
          minWidth: CRM_LEADS_COL_MIN_WIDTHS.status,
          label: t("common.status"),
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: CRM_LEADS_BROWSE_STORAGE_KEY, columns });
}

export type { CrmLeadsColumnId };
