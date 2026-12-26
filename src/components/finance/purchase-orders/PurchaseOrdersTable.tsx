"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, CheckCheck, Copy, ExternalLink, FileText, PackageCheck, RotateCcw, SquareArrowOutUpRight } from "lucide-react";

import { setPurchaseOrderStatus } from "@/app/(main)/dashboard/finance/finance-core-purchase-orders/actions";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { AppTableContextRow } from "@/components/ui/list-table-row-context-menu";
import type { PurchaseOrderStatus } from "@/lib/finance/purchase-orders";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { appToast } from "@/lib/ui/app-toast";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n/useT";
import { purchaseOrderBadgeStatus } from "@/lib/finance/purchase-orders";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

export type PurchaseOrderTableRow = {
  id: string;
  po_number: string;
  status: string;
  order_date: string;
  subject: string | null;
  currency_code: string;
  total_net_minor: number;
  vendor_id: string;
  vendor_name: string | null;
  project_id: string | null;
  project_name: string | null;
};

/** Bestellliste (Einkauf und Lieferantenseite). */
export function PurchaseOrdersTable({
  rows,
  showVendor = true,
  canWrite = false,
}: {
  rows: PurchaseOrderTableRow[];
  showVendor?: boolean;
  /** Statuswechsel im Rechtsklick-Menü (bestätigt, erhalten, storniert, wieder öffnen). */
  canWrite?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const [busy, setBusy] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<PurchaseOrderTableRow | null>(null);

  async function changeStatus(row: PurchaseOrderTableRow, next: PurchaseOrderStatus) {
    setBusy(true);
    const result = await setPurchaseOrderStatus(row.id, next).catch(() => ({ ok: false as const, error: "purchaseOrders.errors.saveFailed" }));
    setBusy(false);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.actions.statusChanged"));
    router.refresh();
  }

  function actionsFor(row: PurchaseOrderTableRow): AppContextMenuAction[] {
    const href = Routes.finance.purchaseOrder(row.id);
    const pdf = `/api/finance/documents/pdf?kind=purchase_order&id=${encodeURIComponent(row.id)}`;
    const active = row.status !== "cancelled";
    return [
      { id: "open", label: t("contextMenu.auto.open"), icon: <ExternalLink />, onSelect: () => router.push(href) },
      {
        id: "open-tab",
        label: t("contextMenu.auto.openNewTab"),
        icon: <SquareArrowOutUpRight />,
        onSelect: () => window.open(href, "_blank", "noopener"),
      },
      {
        id: "pdf",
        label: t("purchaseOrders.actions.pdf"),
        icon: <FileText />,
        hidden: row.status === "draft",
        onSelect: () => window.open(pdf, "_blank", "noopener"),
      },
      {
        id: "confirm",
        label: t("purchaseOrders.actions.confirm"),
        icon: <CheckCheck />,
        separatorBefore: true,
        hidden: !canWrite || row.status !== "sent",
        disabled: busy,
        onSelect: () => void changeStatus(row, "confirmed"),
      },
      {
        id: "receive",
        label: t("purchaseOrders.actions.receive"),
        icon: <PackageCheck />,
        hidden: !canWrite || (row.status !== "sent" && row.status !== "confirmed"),
        disabled: busy,
        onSelect: () => void changeStatus(row, "received"),
      },
      {
        id: "reopen",
        label: t("purchaseOrders.actions.reopen"),
        icon: <RotateCcw />,
        hidden: !canWrite || row.status !== "cancelled",
        disabled: busy,
        onSelect: () => void changeStatus(row, "sent"),
      },
      {
        id: "copy",
        label: t("contextMenu.finance.copyNumber"),
        icon: <Copy />,
        separatorBefore: true,
        onSelect: () => void navigator.clipboard?.writeText(row.po_number).then(() => appToast.success(t("contextMenu.auto.copied"))),
      },
      {
        id: "cancel",
        label: t("purchaseOrders.actions.cancel"),
        icon: <Ban />,
        variant: "destructive",
        separatorBefore: true,
        hidden: !canWrite || !active || row.status === "draft",
        onSelect: () => setCancelTarget(row),
      },
    ];
  }
  if (rows.length === 0) {
    return <p className="px-1 py-6 text-sm text-[var(--shell-text-secondary)]">{t("purchaseOrders.empty")}</p>;
  }
  return (
    <>
    <Table data-purchase-orders-table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("purchaseOrders.number")}</TableHead>
          <TableHead>{t("purchaseOrders.orderDate")}</TableHead>
          {showVendor ? <TableHead>{t("purchaseOrders.vendor")}</TableHead> : null}
          <TableHead>{t("purchaseOrders.subject")}</TableHead>
          <TableHead>{t("purchaseOrders.project")}</TableHead>
          <TableHead>{t("common.status")}</TableHead>
          <TableHead className="text-right">{t("purchaseOrders.net")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <AppTableContextRow
            key={row.id}
            className="cursor-pointer"
            contextMenuActions={actionsFor(row)}
            onClick={() => router.push(Routes.finance.purchaseOrder(row.id))}
          >
            <TableCell className="font-mono">
              <Link href={Routes.finance.purchaseOrder(row.id)} className="ui-link" onClick={(e) => e.stopPropagation()}>
                {row.po_number}
              </Link>
            </TableCell>
            <TableCell>{fmt.date(row.order_date)}</TableCell>
            {showVendor ? <TableCell>{row.vendor_name ?? "—"}</TableCell> : null}
            <TableCell className="max-w-[22rem] truncate">{row.subject ?? "—"}</TableCell>
            <TableCell>
              {row.project_id ? (
                <Link href={Routes.projects.project(row.project_id)} className="ui-link" onClick={(e) => e.stopPropagation()}>
                  {row.project_name ?? "—"}
                </Link>
              ) : (
                "—"
              )}
            </TableCell>
            <TableCell>
              <Badge variant={financeDocumentStatusBadgeVariant(purchaseOrderBadgeStatus(row.status))}>
                {t(`purchaseOrders.status.${row.status}`)}
              </Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">{fmt.currency(row.total_net_minor, row.currency_code)}</TableCell>
          </AppTableContextRow>
        ))}
      </TableBody>
    </Table>
      <FinanceStatusConfirmDialog
        open={cancelTarget !== null}
        busy={busy}
        title={t("purchaseOrders.actions.cancel")}
        description={cancelTarget?.po_number ?? ""}
        confirmLabel={t("purchaseOrders.actions.cancel")}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (!cancelTarget) return;
          const row = cancelTarget;
          void changeStatus(row, "cancelled").then(() => setCancelTarget(null));
        }}
      />
    </>
  );
}
