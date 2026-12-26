"use client";

import { useMemo } from "react";
import {
  DH_BROWSE_COL_MIN_WIDTHS,
  DH_BROWSE_COL_WIDTHS,
  type DocumentsHubBrowseColumnId,
} from "@/lib/finance/documents-hub-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useDocumentsHubBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "section" as DocumentsHubBrowseColumnId,
        defaultWidth: DH_BROWSE_COL_WIDTHS.section,
        minWidth: DH_BROWSE_COL_MIN_WIDTHS.section,
        hideable: false,
        label: t("finance.documentsHub.colSection"),
      },
      {
        id: "title" as DocumentsHubBrowseColumnId,
        defaultWidth: DH_BROWSE_COL_WIDTHS.title,
        minWidth: DH_BROWSE_COL_MIN_WIDTHS.title,
        hideable: false,
        label: t("finance.documentsHub.colTitle"),
      },
      {
        id: "description" as DocumentsHubBrowseColumnId,
        defaultWidth: DH_BROWSE_COL_WIDTHS.description,
        minWidth: DH_BROWSE_COL_MIN_WIDTHS.description,
        label: t("finance.documentsHub.colDescription"),
      },
      {
        id: "link" as DocumentsHubBrowseColumnId,
        defaultWidth: DH_BROWSE_COL_WIDTHS.link,
        minWidth: DH_BROWSE_COL_MIN_WIDTHS.link,
        hideable: false,
        label: t("finance.documentsHub.colLink"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-documents-hub-browse-v1",
    columns,
  });
}

export type { DocumentsHubBrowseColumnId };
