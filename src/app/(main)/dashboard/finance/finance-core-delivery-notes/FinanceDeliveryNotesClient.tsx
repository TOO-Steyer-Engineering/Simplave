"use client";

import { useMemo, useState } from "react";
import { FinanceDeliveryNoteCreateDialog } from "@/components/finance/create/FinanceHubCreateDialogs";
import { FinanceHubDocumentListShell } from "@/components/finance/FinanceHubDocumentListShell";
import { useT } from "@/i18n/useT";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { FINANCE_HUB_DOCUMENT_LIST_COL_CLASS } from "@/lib/finance/finance-ui-patterns";
import type {
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { DeliveryNoteListRow } from "../_lib/build-finance-hub-document-list";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type Props = {
  rows: DeliveryNoteListRow[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  canWrite: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
};

export default function FinanceDeliveryNotesClient({
  rows: rowsProp,
  viewById,
  canWrite,
  createOptions,
}: Props) {
  const { tenantId } = useQueryScope();
  const rows = useRscSeededQuery({
    queryKey: financeKeys.deliveryNotes(tenantId),
    initialData: rowsProp,
  });
  const t = useT();
  const fmt = useRegionalFormatters();
  const [createOpen, setCreateOpen] = useState(false);

  const extraColumns = useMemo(
    (): FinanceHubDocumentExtraColumn<DeliveryNoteListRow>[] => [
      {
        header: t("financeDeliveryNotes.deliveryDate"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: DeliveryNoteListRow) => row.delivery_date },
        renderCell: (row: DeliveryNoteListRow) =>
          row.delivery_date ? fmt.date(row.delivery_date) : "—",
      },
      {
        header: t("financeDeliveryNotes.issueDate"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: DeliveryNoteListRow) => row.issue_date },
        renderCell: (row: DeliveryNoteListRow) =>
          row.issue_date ? fmt.date(row.issue_date) : "—",
      },
    ],
    [fmt, t],
  );

  return (
    <FinanceHubDocumentListShell
      titleKey="financeDeliveryNotes.title"
      searchId="finance-delivery-notes-search"
      storageKey="easy-erp:finance-delivery-notes-v2"
      canWrite={canWrite}
      createDialog={
        canWrite ? (
          <FinanceDeliveryNoteCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
        ) : null
      }
      countLabelKey="financeDeliveryNotes.title"
      emptyMessageKey="financeDeliveryNotes.noItems"
      statusLabelPrefix="financeDeliveryNotes.status."
      rows={rows}
      viewById={viewById}
      extraColumns={extraColumns}
    />
  );
}
