"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { createInvoiceFromModal } from "@/app/(main)/dashboard/finance/_actions/finance-document-create-modal";
import { setOrderStatus } from "@/app/(main)/dashboard/finance/finance-core-orders/[orderId]/actions";
import { DocumentMoreMenu } from "@/components/finance/document-page/DocumentMoreMenu";
import { FinanceDocumentSendDialog } from "@/components/finance/FinanceDocumentSendDialog";
import { FinanceDocumentWorkbenchActions } from "@/components/finance/FinanceDocumentWorkbenchActions";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { OrdersToProjectDialog } from "@/components/finance/OrdersToProjectDialog";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";

/** Aktionen im Kopf der AB-Seite, je nach Status. */
export function OrderHeaderActions({
  order,
  canWrite,
  canManage,
  canManageProjects = false,
}: {
  order: {
    id: string;
    number: string;
    status: string;
    customerId: string | null;
    customerName?: string | null;
    subject: string | null;
    orderDate?: string | null;
    grossMinor?: number;
    currencyCode?: string;
  };
  canWrite: boolean;
  canManage: boolean;
  /** „In Projekt übernehmen“ nur mit projects.manage. */
  canManageProjects?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [sendOpen, setSendOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const fmt = useRegionalFormatters();

  async function changeStatus(next: "open" | "completed" | "cancelled") {
    setBusy(next);
    try {
      await setOrderStatus(order.id, next);
      const key = next === "open" ? "reopened" : next;
      appToast.success(t(`financeOrders.listStatus.${key}`, { number: order.number }));
      router.refresh();
    } catch {
      appToast.error(t("financeOrders.listStatus.failed"));
    } finally {
      setBusy(null);
    }
  }

  async function createInvoice() {
    if (!order.customerId) return;
    setBusy("invoice");
    const result = await createInvoiceFromModal({
      customer_id: order.customerId,
      order_id: order.id,
      subject: order.subject,
    });
    setBusy(null);
    if (!result.ok) {
      appToast.error(t("financeDocumentPage.createInvoice"));
      return;
    }
    router.push(`${Routes.finance.invoicesCore}/${result.id}`);
  }

  const isOpen = order.status === "open";
  const isCompleted = order.status === "completed";

  return (
    <>
      <FinanceDocumentWorkbenchActions kind="order" documentId={order.id} status={order.status} canWrite={canWrite} showDraftSave={false} />
      {canWrite && order.status !== "cancelled" ? (
        <>
          <Button type="button" variant="outline" onClick={() => setSendOpen(true)} data-order-send>
            {t("financeDocumentPage.send")}
          </Button>
          <FinanceDocumentSendDialog
            kind="order"
            documentId={order.id}
            typeLabel={t("financeMail.settings.kind.order")}
            open={sendOpen}
            onOpenChange={setSendOpen}
            onSent={() => router.refresh()}
          />
        </>
      ) : null}
      {canManage && isOpen ? (
        <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void changeStatus("completed")} data-order-complete>
          {t("financeOrders.listStatus.complete")}
        </Button>
      ) : null}
      {canManage && isCompleted ? (
        <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void changeStatus("open")} data-order-reopen>
          {t("financeOrders.listStatus.reopen")}
        </Button>
      ) : null}
      {canWrite && order.status !== "cancelled" && order.customerId ? (
        <Button type="button" variant="default" disabled={busy !== null} onClick={() => void createInvoice()} data-order-create-invoice>
          {t("financeDocumentPage.createInvoice")}
        </Button>
      ) : null}
      {(canManage && isOpen) || canManageProjects ? (
        <DocumentMoreMenu
          actions={[
            ...(canManageProjects
              ? [{ id: "to-project", label: t("financeOrders.toProject.action"), onSelect: () => setProjectOpen(true) }]
              : []),
            ...(canManage && isOpen
              ? [
                  {
                    id: "cancel",
                    label: t("financeOrders.listStatus.cancel"),
                    destructive: true,
                    onSelect: () => setCancelOpen(true),
                  },
                ]
              : []),
          ]}
        />
      ) : null}
      {canManageProjects ? (
        <OrdersToProjectDialog
          orders={[
            {
              id: order.id,
              order_number: order.number,
              customer_id: order.customerId,
              customer_name: order.customerName ?? null,
              subject: order.subject,
              order_date: order.orderDate ?? null,
              total_gross_minor: order.grossMinor ?? 0,
              currency_code: order.currencyCode ?? "EUR",
            },
          ]}
          open={projectOpen}
          onOpenChange={setProjectOpen}
          formatMoney={(minor, currency) => fmt.currency(minor, currency)}
        />
      ) : null}
      <FinanceStatusConfirmDialog
        open={cancelOpen}
        busy={busy === "cancelled"}
        title={t("financeOrders.listStatus.cancelTitle", { number: order.number })}
        description={t("financeOrders.listStatus.cancelDescription")}
        confirmLabel={t("financeOrders.listStatus.cancel")}
        onCancel={() => setCancelOpen(false)}
        onConfirm={() => void changeStatus("cancelled").finally(() => setCancelOpen(false))}
      />
    </>
  );
}
