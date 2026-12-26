"use client";

import { useMemo, useState } from "react";
import { FinanceReceiptCreateDialog } from "@/components/finance/create/FinanceHubCreateDialogs";
import { FinanceHubDocumentListShell } from "@/components/finance/FinanceHubDocumentListShell";
import { useT } from "@/i18n/useT";
import { FINANCE_HUB_DOCUMENT_LIST_COL_CLASS } from "@/lib/finance/finance-ui-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type {
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";
import type { ReceiptListRow } from "../_lib/build-finance-hub-document-list";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type Props = {
  rows: ReceiptListRow[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  canWrite: boolean;
};

export default function FinanceReceiptsClient({ rows: rowsProp, viewById, canWrite }: Props) {
  const { tenantId } = useQueryScope();
  const rows = useRscSeededQuery({
    queryKey: financeKeys.receipts(tenantId),
    initialData: rowsProp,
  });
  const t = useT();
  const fmt = useRegionalFormatters();
  const [createOpen, setCreateOpen] = useState(false);

  const paymentMethodLabels: Record<string, string> = {
    bank_transfer: t("financeReceipt.paymentMethod.bankTransfer"),
    cash: t("financeReceipt.paymentMethod.cash"),
    card: t("financeReceipt.paymentMethod.card"),
    other: t("financeReceipt.paymentMethod.other"),
  };

  const extraColumns = useMemo(
    (): FinanceHubDocumentExtraColumn<ReceiptListRow>[] => [
      {
        header: t("financeReceipt.amount"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.amount,
        cellClassName: "text-right font-mono text-xs",
        filter: { kind: "amount", getValue: (row: ReceiptListRow) => row.amount_minor },
        renderCell: (row: ReceiptListRow) => fmt.currency(row.amount_minor, row.currency_code),
      },
      {
        header: t("financeReceipt.paymentMethodLabel"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.meta,
        cellClassName: "text-xs",
        filter: {
          kind: "select",
          getValue: (row: ReceiptListRow) => row.payment_method,
          buildOptions: () =>
            Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label })),
        },
        renderCell: (row: ReceiptListRow) =>
          paymentMethodLabels[row.payment_method] ?? row.payment_method,
      },
      {
        header: t("financeReceipt.issueDate"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: ReceiptListRow) => row.issue_date },
        renderCell: (row: ReceiptListRow) => (row.issue_date ? fmt.date(row.issue_date) : "—"),
      },
    ],
    [fmt, paymentMethodLabels, t],
  );

  return (
    <FinanceHubDocumentListShell
      titleKey="financeReceipt.title"
      searchId="finance-receipts-search"
      storageKey="easy-erp:finance-receipts-v2"
      canWrite={canWrite}
      createDialog={
        canWrite ? <FinanceReceiptCreateDialog open={createOpen} onOpenChange={setCreateOpen} /> : null
      }
      countLabelKey="financeReceipt.title"
      emptyMessageKey="financeReceipt.noItems"
      statusLabelPrefix="financeReceipt.status."
      rows={rows}
      viewById={viewById}
      extraColumns={extraColumns}
    />
  );
}
