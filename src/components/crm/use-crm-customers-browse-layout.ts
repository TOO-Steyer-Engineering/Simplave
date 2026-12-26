"use client";

import { useMemo } from "react";
import {
  CRM_CUSTOMERS_BROWSE_STORAGE_KEY,
  CRM_CUSTOMERS_COL_MIN_WIDTHS,
  CRM_CUSTOMERS_COL_WIDTHS,
  CRM_CUSTOMER_STATUS_VALUES,
  type CrmCustomersColumnId,
} from "@/lib/crm/crm-customers-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useCrmCustomersBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "id" as CrmCustomersColumnId,
          defaultWidth: CRM_CUSTOMERS_COL_WIDTHS.id,
          minWidth: CRM_CUSTOMERS_COL_MIN_WIDTHS.id,
          label: t("common.id"),
        },
        {
          id: "name" as CrmCustomersColumnId,
          defaultWidth: CRM_CUSTOMERS_COL_WIDTHS.name,
          minWidth: CRM_CUSTOMERS_COL_MIN_WIDTHS.name,
          hideable: false,
          label: t("common.name"),
        },
        {
          id: "leads" as CrmCustomersColumnId,
          defaultWidth: CRM_CUSTOMERS_COL_WIDTHS.leads,
          minWidth: CRM_CUSTOMERS_COL_MIN_WIDTHS.leads,
          label: t("crm.leads.title"),
        },
        {
          id: "opportunities" as CrmCustomersColumnId,
          defaultWidth: CRM_CUSTOMERS_COL_WIDTHS.opportunities,
          minWidth: CRM_CUSTOMERS_COL_MIN_WIDTHS.opportunities,
          label: t("crm.opportunities.title"),
        },
        {
          id: "offers" as CrmCustomersColumnId,
          defaultWidth: CRM_CUSTOMERS_COL_WIDTHS.offers,
          minWidth: CRM_CUSTOMERS_COL_MIN_WIDTHS.offers,
          label: t("nav.offers"),
        },
        {
          id: "status" as CrmCustomersColumnId,
          defaultWidth: CRM_CUSTOMERS_COL_WIDTHS.status,
          minWidth: CRM_CUSTOMERS_COL_MIN_WIDTHS.status,
          label: t("common.status"),
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: CRM_CUSTOMERS_BROWSE_STORAGE_KEY, columns });
}

export type { CrmCustomersColumnId };
