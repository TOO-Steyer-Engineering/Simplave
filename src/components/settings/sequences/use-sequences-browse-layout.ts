"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import {
  SEQUENCE_LIST_COL_MIN_WIDTHS,
  SEQUENCE_LIST_COL_WIDTHS,
} from "@/lib/sequences/sequences-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { SequenceBrowseColumnId } from "./SequencesBrowseTable";

export function useSequencesBrowseLayout(storageKey: string) {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "id" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.id,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "name" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.name,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.name,
            hideable: false,
            label: t("common.name"),
          },
          {
            id: "type" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.type,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.type,
            label: t("common.type"),
          },
          {
            id: "prefix" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.prefix,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.prefix,
            label: t("financeSequences.prefix"),
          },
          {
            id: "infix" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.infix,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.infix,
            label: t("financeSequences.listCol.separator"),
          },
          {
            id: "padding" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.padding,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.padding,
            label: t("financeSequences.listCol.padding"),
          },
          {
            id: "reset" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.reset,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.reset,
            label: t("financeSequences.listCol.resetPolicy"),
          },
          {
            id: "next" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.next,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.next,
            label: t("financeSequences.listCol.nextValue"),
          },
          {
            id: "preview" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.preview,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.preview,
            label: t("financeSequences.preview"),
          },
          {
            id: "status" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.status,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "actions" as SequenceBrowseColumnId,
            defaultWidth: SEQUENCE_LIST_COL_WIDTHS.actions,
            minWidth: SEQUENCE_LIST_COL_MIN_WIDTHS.actions,
            hideable: false,
            label: t("common.actions"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey, columns });
}
