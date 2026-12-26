"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ListBrowseSearch } from "@/components/ui/list-browse-search";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  AppTable,
  AppTableCell,
  AppTableContextRow,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import {
  PROJECT_FINANCE_INVOICE_LIST_COL_MIN_WIDTHS,
  PROJECT_FINANCE_INVOICE_LIST_COL_WIDTHS,
  PROJECT_FINANCE_INVOICE_LIST_TABLE_CLASS,
} from "@/lib/projects/project-finance-ui-patterns";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import type { ProjectFinanceInvoiceRow } from "@/lib/projects/project-finance-read-model";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

const KNOWN_INVOICE_STATUS_FOR_I18N = new Set(["draft", "sent", "paid", "void", "overdue", "issued"]);

function invoiceStatusKey(status: string): string {
  const m: Record<string, string> = {
    draft: "finance.invoices.status.draft",
    sent: "finance.invoices.status.sent",
    paid: "finance.invoices.status.paid",
    void: "finance.invoices.status.void",
    overdue: "finance.invoices.status.overdue",
    issued: "finance.invoices.status.sent",
  };
  return m[status] ?? `finance.invoices.status.${status}`;
}

function approvalKey(state: string): string {
  const m: Record<string, string> = {
    pending: "finance.invoices.projectAxis.state.pending",
    approved: "finance.invoices.projectAxis.state.approved",
    rejected: "finance.invoices.projectAxis.state.rejected",
  };
  return m[state] ?? state;
}

function projectInvoiceApprovalBadgeVariant(state: string): "success" | "destructive" | "secondary" | "neutral" {
  if (state === "approved") return "success";
  if (state === "rejected") return "destructive";
  if (state === "pending") return "secondary";
  return "neutral";
}

type Props = {
  invoices: ProjectFinanceInvoiceRow[];
  regionalSettings: EffectiveRegionalSettings;
};

export function ProjectFinanceInvoicesBrowseTable({ invoices, regionalSettings }: Props) {
  const t = useT();
  const fmt = regionalFormatters(regionalSettings);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((inv) =>
      [inv.invoice_number, inv.customer_name, inv.status, inv.approval_state].some((field) =>
        field?.toLowerCase().includes(q),
      ),
    );
  }, [invoices, query]);

  type ColId = keyof typeof PROJECT_FINANCE_INVOICE_LIST_COL_WIDTHS;
  const layout = useListBrowseTableResize(
    "easy-erp:project-finance-invoices",
    PROJECT_FINANCE_INVOICE_LIST_COL_WIDTHS,
    PROJECT_FINANCE_INVOICE_LIST_COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <div className="space-y-4">
      {invoices.length > 0 ? (
        <ListBrowseSearch
          value={query}
          onChange={setQuery}
          id="project-finance-invoices-search"
        />
      ) : null}

      <AppTable
        className={PROJECT_FINANCE_INVOICE_LIST_TABLE_CLASS}
        style={{ minWidth: layout.tableMinWidth }}
      >
        <ListBrowseTableColGroup
          columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
        />
        <AppTableHeader>
          <TableRow>
            <AppTableHead onResizeStart={resize("number")}>
              {t("projectFinanceTracking.invoices.colNumber")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("customer")}>
              {t("projectFinanceTracking.invoices.colCustomer")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("amount")} className="text-right">
              {t("projectFinanceTracking.invoices.colAmount")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("due")}>
              {t("projectFinanceTracking.invoices.colDue")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("status")}>
              {t("projectFinanceTracking.invoices.colStatus")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("approval")}>
              {t("projectFinanceTracking.invoices.colApproval")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("actions")}>
              {t("projectFinanceTracking.invoices.colFinance")}
            </AppTableHead>
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {filtered.length === 0 ? (
            <AppTableEmptyRow colSpan={layout.colSpan}>
              <p>{invoices.length === 0 ? t("projectFinanceTracking.invoices.empty") : t("common.noData")}</p>
            </AppTableEmptyRow>
          ) : (
            filtered.map((inv) => {
              const statusLabel = KNOWN_INVOICE_STATUS_FOR_I18N.has(inv.status)
                ? t(invoiceStatusKey(inv.status))
                : inv.status;

              const rowActions: ListTableRowAction[] = [
                {
                  id: "open-finance",
                  label: t("projectFinanceTracking.invoices.linkFinance"),
                  onSelect: () => {
                    window.location.href = Routes.finance.invoice(inv.id);
                  },
                },
              ];

              return (
                <AppTableContextRow key={inv.id} contextMenuActions={rowActions}>
                  <AppTableCell className="font-mono text-xs text-muted-foreground">
                    {inv.invoice_number ? (
                      <Link href={Routes.finance.invoice(inv.id)} className="ui-link">
                        {inv.invoice_number}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </AppTableCell>
                  <AppTableCell className="font-medium">{inv.customer_name ?? "—"}</AppTableCell>
                  <AppTableCell className="text-right font-mono text-xs tabular-nums">
                    {fmt.currency(inv.total_cents, inv.currency_code)}
                  </AppTableCell>
                  <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                    {inv.due_date ? fmt.date(inv.due_date) : "—"}
                  </AppTableCell>
                  <AppTableCell className="py-2">
                    <Badge
                      variant={financeDocumentStatusBadgeVariant(inv.status)}
                      className="max-w-full truncate text-[0.65rem]"
                    >
                      {statusLabel}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className="py-2">
                    {inv.approval_state ? (
                      <Badge
                        variant={projectInvoiceApprovalBadgeVariant(inv.approval_state)}
                        className="max-w-full truncate text-[0.65rem]"
                      >
                        {t(approvalKey(inv.approval_state))}
                      </Badge>
                    ) : (
                      <span
                        className="text-xs text-muted-foreground"
                        title={t("projectFinanceTracking.invoices.approvalRecordMissingHint")}
                      >
                        {t("projectFinanceTracking.invoices.approvalRecordMissing")}
                      </span>
                    )}
                  </AppTableCell>
                  <AppTableCell className="py-2">
                    <Link
                      href={Routes.finance.invoice(inv.id)}
                      className={buttonClasses({ variant: "secondary", size: "xs" })}
                    >
                      {t("projectFinanceTracking.invoices.linkFinance")}
                    </Link>
                  </AppTableCell>
                </AppTableContextRow>
              );
            })
          )}
        </TableBody>
      </AppTable>

      <p className="text-xs text-muted-foreground">
        {filtered.length} {t("projectFinanceTracking.invoices.title")}
      </p>
    </div>
  );
}
