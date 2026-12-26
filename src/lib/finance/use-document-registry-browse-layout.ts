"use client";

import { useMemo } from "react";
import {
  DOCUMENT_REGISTRY_BROWSE_STORAGE_KEY,
  DOCUMENT_REGISTRY_COL_MIN_WIDTHS,
  DOCUMENT_REGISTRY_COL_WIDTHS,
  type DocumentRegistryColumnId,
} from "@/lib/finance/document-registry-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useDocumentRegistryBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "number" as DocumentRegistryColumnId,
          defaultWidth: DOCUMENT_REGISTRY_COL_WIDTHS.number,
          minWidth: DOCUMENT_REGISTRY_COL_MIN_WIDTHS.number,
          hideable: false,
          label: t("documentRegistry.number"),
        },
        {
          id: "type" as DocumentRegistryColumnId,
          defaultWidth: DOCUMENT_REGISTRY_COL_WIDTHS.type,
          minWidth: DOCUMENT_REGISTRY_COL_MIN_WIDTHS.type,
          label: t("documentRegistry.typeFilter"),
        },
        {
          id: "status" as DocumentRegistryColumnId,
          defaultWidth: DOCUMENT_REGISTRY_COL_WIDTHS.status,
          minWidth: DOCUMENT_REGISTRY_COL_MIN_WIDTHS.status,
          label: t("common.status"),
        },
        {
          id: "compliance" as DocumentRegistryColumnId,
          defaultWidth: DOCUMENT_REGISTRY_COL_WIDTHS.compliance,
          minWidth: DOCUMENT_REGISTRY_COL_MIN_WIDTHS.compliance,
          label: t("documentRegistry.compliance"),
        },
        {
          id: "date" as DocumentRegistryColumnId,
          defaultWidth: DOCUMENT_REGISTRY_COL_WIDTHS.date,
          minWidth: DOCUMENT_REGISTRY_COL_MIN_WIDTHS.date,
          label: t("common.createdAt"),
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: DOCUMENT_REGISTRY_BROWSE_STORAGE_KEY,
    columns,
  });
}

export type { DocumentRegistryColumnId };
