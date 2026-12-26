"use client";

import { useMemo } from "react";
import {
  FINANCE_AUDIT_BROWSE_STORAGE_KEY,
  FINANCE_AUDIT_COL_MIN_WIDTHS,
  FINANCE_AUDIT_COL_WIDTHS,
  type FinanceAuditColumnId,
} from "@/lib/finance/finance-audit-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useFinanceAuditBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "date" as FinanceAuditColumnId,
          defaultWidth: FINANCE_AUDIT_COL_WIDTHS.date,
          minWidth: FINANCE_AUDIT_COL_MIN_WIDTHS.date,
          hideable: false,
          label: t("common.date"),
        },
        {
          id: "type" as FinanceAuditColumnId,
          defaultWidth: FINANCE_AUDIT_COL_WIDTHS.type,
          minWidth: FINANCE_AUDIT_COL_MIN_WIDTHS.type,
          label: t("common.type"),
        },
        {
          id: "action" as FinanceAuditColumnId,
          defaultWidth: FINANCE_AUDIT_COL_WIDTHS.action,
          minWidth: FINANCE_AUDIT_COL_MIN_WIDTHS.action,
          label: t("common.actions"),
        },
        {
          id: "source" as FinanceAuditColumnId,
          defaultWidth: FINANCE_AUDIT_COL_WIDTHS.source,
          minWidth: FINANCE_AUDIT_COL_MIN_WIDTHS.source,
          label: t("financeAudit.sourceLabel"),
        },
        {
          id: "entityId" as FinanceAuditColumnId,
          defaultWidth: FINANCE_AUDIT_COL_WIDTHS.entityId,
          minWidth: FINANCE_AUDIT_COL_MIN_WIDTHS.entityId,
          label: t("financeAudit.entityId"),
        },
        {
          id: "details" as FinanceAuditColumnId,
          defaultWidth: FINANCE_AUDIT_COL_WIDTHS.details,
          minWidth: FINANCE_AUDIT_COL_MIN_WIDTHS.details,
          label: t("common.details"),
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: FINANCE_AUDIT_BROWSE_STORAGE_KEY,
    columns,
  });
}

export type { FinanceAuditColumnId };
