"use client";

import { useMemo, useState } from "react";
import { FinancePaymentConfirmationCreateDialog } from "@/components/finance/create/FinanceHubCreateDialogs";
import { FinanceHubDocumentListShell } from "@/components/finance/FinanceHubDocumentListShell";
import { useT } from "@/i18n/useT";
import { FINANCE_HUB_DOCUMENT_LIST_COL_CLASS } from "@/lib/finance/finance-ui-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type {
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";
import type { PaymentConfirmationListRow } from "../_lib/build-finance-hub-document-list";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type Props = {
  rows: PaymentConfirmationListRow[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  canWrite: boolean;
};

export default function FinancePaymentConfirmationsClient({
  rows: rowsProp,
  viewById,
  canWrite,
}: Props) {
  const { tenantId } = useQueryScope();
  const rows = useRscSeededQuery({
    queryKey: financeKeys.paymentConfirmations(tenantId),
    initialData: rowsProp,
  });
  const t = useT();
  const fmt = useRegionalFormatters();
  const [createOpen, setCreateOpen] = useState(false);

  const paymentMethodLabels: Record<string, string> = {
    bank_transfer: t("financePaymentConfirmation.paymentMethod.bankTransfer"),
    cash: t("financePaymentConfirmation.paymentMethod.cash"),
    card: t("financePaymentConfirmation.paymentMethod.card"),
    other: t("financePaymentConfirmation.paymentMethod.other"),
  };

  const extraColumns = useMemo(
    (): FinanceHubDocumentExtraColumn<PaymentConfirmationListRow>[] => [
      {
        header: t("financePaymentConfirmation.amount"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.amount,
        cellClassName: "text-right font-mono text-xs",
        filter: { kind: "amount", getValue: (row: PaymentConfirmationListRow) => row.amount_minor },
        renderCell: (row: PaymentConfirmationListRow) =>
          fmt.currency(row.amount_minor, row.currency_code),
      },
      {
        header: t("financePaymentConfirmation.paymentMethodLabel"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.meta,
        cellClassName: "text-xs",
        filter: {
          kind: "select",
          getValue: (row: PaymentConfirmationListRow) => row.payment_method,
          buildOptions: () =>
            Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label })),
        },
        renderCell: (row: PaymentConfirmationListRow) =>
          paymentMethodLabels[row.payment_method] ?? row.payment_method,
      },
      {
        header: t("financePaymentConfirmation.paymentDate"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: PaymentConfirmationListRow) => row.payment_date },
        renderCell: (row: PaymentConfirmationListRow) =>
          row.payment_date ? fmt.date(row.payment_date) : "—",
      },
    ],
    [fmt, paymentMethodLabels, t],
  );

  return (
    <FinanceHubDocumentListShell
      titleKey="financePaymentConfirmation.title"
      searchId="finance-payment-confirmations-search"
      storageKey="easy-erp:finance-payment-confirmations-v2"
      canWrite={canWrite}
      createDialog={
        canWrite ? (
          <FinancePaymentConfirmationCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
        ) : null
      }
      countLabelKey="financePaymentConfirmation.title"
      emptyMessageKey="financePaymentConfirmation.noItems"
      statusLabelPrefix="financePaymentConfirmation.status."
      rows={rows}
      viewById={viewById}
      extraColumns={extraColumns}
    />
  );
}
