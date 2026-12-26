"use client";

import { Camera } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { ReceiptScanUploadDialog } from "@/app/(main)/dashboard/finance/belegscan/ReceiptScanUploadDialog";
import { FinanceExpenseReceiptCreateDialog } from "@/components/finance/create/FinanceHubCreateDialogs";
import { FinanceHubDocumentListShell } from "@/components/finance/FinanceHubDocumentListShell";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";
import { FINANCE_HUB_DOCUMENT_LIST_COL_CLASS } from "@/lib/finance/finance-ui-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type {
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";
import { peekAtlasScanOpen, stashAtlasScanOpen } from "@/lib/ai/atlas-create-prefill-pending";
import { Routes } from "@/lib/routes";
import type { ExpenseReceiptListRow } from "../_lib/build-finance-hub-document-list";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type Props = {
  rows: ExpenseReceiptListRow[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  canWrite: boolean;
  aiEnabled: boolean;
};

export default function FinanceExpenseReceiptsClient({
  rows: rowsProp,
  viewById,
  canWrite,
  aiEnabled,
}: Props) {
  const { tenantId } = useQueryScope();
  const rows = useRscSeededQuery({
    queryKey: financeKeys.expenseReceipts(tenantId),
    initialData: rowsProp,
  });
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("scan") === "1" && canWrite) {
      stashAtlasScanOpen();
      router.replace(Routes.finance.expenseReceipts);
    }
    if (canWrite && peekAtlasScanOpen()) {
      setScanOpen(true);
    }
  }, [searchParams, canWrite, router]);

  const categoryLabels: Record<string, string> = {
    travel: t("financeExpenseReceipt.category.travel"),
    material: t("financeExpenseReceipt.category.material"),
    office: t("financeExpenseReceipt.category.office"),
    software: t("financeExpenseReceipt.category.software"),
    other: t("financeExpenseReceipt.category.other"),
  };

  const extraColumns = useMemo(
    (): FinanceHubDocumentExtraColumn<ExpenseReceiptListRow>[] => [
      {
        header: t("financeExpenseReceipt.categoryLabel"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.meta,
        cellClassName: "text-xs",
        filter: {
          kind: "select",
          getValue: (row: ExpenseReceiptListRow) => row.category,
          buildOptions: () =>
            Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
        },
        renderCell: (row: ExpenseReceiptListRow) => categoryLabels[row.category] ?? row.category,
      },
      {
        header: t("financeExpenseReceipt.amount"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.amount,
        cellClassName: "text-right font-mono text-xs",
        filter: { kind: "amount", getValue: (row: ExpenseReceiptListRow) => row.amount_minor },
        renderCell: (row: ExpenseReceiptListRow) => fmt.currency(row.amount_minor, row.currency_code),
      },
      {
        header: t("financeExpenseReceipt.vendorName"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.name,
        filter: { kind: "text", getValue: (row: ExpenseReceiptListRow) => row.vendor_name },
        renderCell: (row: ExpenseReceiptListRow) => row.vendor_name ?? "—",
      },
      {
        header: t("financeExpenseReceipt.expenseDate"),
        headClassName: FINANCE_HUB_DOCUMENT_LIST_COL_CLASS.date,
        cellClassName: "text-xs tabular-nums text-muted-foreground",
        filter: { kind: "date", getValue: (row: ExpenseReceiptListRow) => row.expense_date },
        renderCell: (row: ExpenseReceiptListRow) =>
          row.expense_date ? fmt.date(row.expense_date) : "—",
      },
    ],
    [categoryLabels, fmt, t],
  );

  return (
    <FinanceHubDocumentListShell
      titleKey="financeExpenseReceipt.title"
      searchId="finance-expense-receipts-search"
      storageKey="easy-erp:finance-expense-receipts-v2"
      canWrite={canWrite}
      createTrailing={
        canWrite ? (
          <BrowseHoverHint
              title={t("nav.receiptScan")}
              body={t("finance.receiptScan.subtitle")}
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                  aria-label={t("nav.receiptScan")}
                  onClick={() => setScanOpen(true)}
                />
              }
            >
              <Camera className="size-3.5" aria-hidden />
            </BrowseHoverHint>
        ) : null
      }
      createDialog={
        canWrite ? (
          <>
            <FinanceExpenseReceiptCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
            <ReceiptScanUploadDialog
              open={scanOpen}
              onOpenChange={setScanOpen}
              aiEnabled={aiEnabled}
            />
          </>
        ) : null
      }
      countLabelKey="financeExpenseReceipt.title"
      emptyMessageKey="financeExpenseReceipt.noItems"
      statusLabelPrefix="financeExpenseReceipt.status."
      rows={rows}
      viewById={viewById}
      extraColumns={extraColumns}
      searchFields={(row) => [
        row.documentNumber,
        row.displayName,
        row.title,
        row.vendor_name,
        row.category,
        row.id,
      ]}
    />
  );
}
