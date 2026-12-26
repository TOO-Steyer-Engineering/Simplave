"use client";

import type { ListBrowseColumnDef } from "@/lib/ui/list-browse-table";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useFinanceDocumentListLayout<T extends string>(
  storageKey: string,
  columns: ListBrowseColumnDef<T>[],
) {
  return useListBrowseTableLayout({ storageKey, columns });
}
