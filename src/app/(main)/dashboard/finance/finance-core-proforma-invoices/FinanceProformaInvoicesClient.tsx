"use client";

import { useMemo, useState } from "react";
import { FinanceProformaInvoiceCreateDialog } from "@/components/finance/create/FinanceHubCreateDialogs";
import { FinanceHubDocumentListShell } from "@/components/finance/FinanceHubDocumentListShell";
import { useT } from "@/i18n/useT";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { FINANCE_HUB_DOCUMENT_LIST_COL_CLASS } from "@/lib/finance/finance-ui-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type {
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";
import type { ProformaInvoiceListRow } from "../_lib/build-finance-hub-document-list";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type Props = {
  rows: ProformaInvoiceListRow[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  canWrite: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
};

export default function FinanceProformaInvoicesClient({
  rows: rowsProp,
  viewById,
  canWrite,
  createOptions,
}: Props) {
  const { tenantId } = useQueryScope();
  const rows = useRscSeededQuery({
    queryKey: financeKeys.proforma(tenantId),
    initialData: rowsProp,
  });
  const t = useT();
  const fmt = useRegionalFormatters();
  const [createOpen, setCreateOpen] = useState(false);

  const extraColumns = useMemo(
    (): FinanceHubDocumentExtraColumn<ProformaInvoiceListRow>[] => [
      {
        header: t("financeProformaInvoice.issueDate"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: ProformaInvoiceListRow) => row.issue_date },
        renderCell: (row: ProformaInvoiceListRow) =>
          row.issue_date ? fmt.date(row.issue_date) : "—",
      },
      {
        header: t("financeProformaInvoice.validUntil"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: ProformaInvoiceListRow) => row.valid_until },
        renderCell: (row: ProformaInvoiceListRow) =>
          row.valid_until ? fmt.date(row.valid_until) : "—",
      },
      {
        header: t("finance.gross"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.amount,
        cellClassName: "text-right font-mono text-xs",
        filter: { kind: "amount", getValue: (row: ProformaInvoiceListRow) => row.total_amount_minor },
        renderCell: (row: ProformaInvoiceListRow) =>
          fmt.currency(row.total_amount_minor, row.currency_code),
      },
    ],
    [fmt, t],
  );

  return (
    <FinanceHubDocumentListShell
      titleKey="financeProformaInvoice.title"
      searchId="finance-proforma-search"
      storageKey="easy-erp:finance-proforma-v2"
      canWrite={canWrite}
      createDialog={
        canWrite ? (
          <FinanceProformaInvoiceCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
        ) : null
      }
      countLabelKey="financeProformaInvoice.title"
      emptyMessageKey="financeProformaInvoice.noItems"
      statusLabelPrefix="financeProformaInvoice.status."
      rows={rows}
      viewById={viewById}
      extraColumns={extraColumns}
    />
  );
}
