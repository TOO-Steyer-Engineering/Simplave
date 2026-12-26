"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import {
  deletePurchaseOrderDraft,
  setPurchaseOrderStatus,
} from "@/app/(main)/dashboard/finance/finance-core-purchase-orders/actions";
import { DocumentMoreMenu } from "@/components/finance/document-page/DocumentMoreMenu";
import { FinanceDocumentSendDialog } from "@/components/finance/FinanceDocumentSendDialog";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { PurchaseOrderStatus } from "@/lib/finance/purchase-orders";
import { forgetBackPath } from "@/lib/nav/back-history";
import { purchaseOrdersHubHref } from "@/lib/nav/module-hub-tabs";
import { appToast } from "@/lib/ui/app-toast";

/** Kopf der Bestellung: Vorschau, PDF, Senden, Status, Entwurf löschen. */
export function PurchaseOrderHeaderActions({
  po,
  canWrite,
  canManage,
}: {
  po: { id: string; number: string; status: string };
  canWrite: boolean;
  canManage: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  const query = `kind=purchase_order&id=${encodeURIComponent(po.id)}`;

  async function changeStatus(next: PurchaseOrderStatus) {
    setBusy(true);
    const result = await setPurchaseOrderStatus(po.id, next);
    setBusy(false);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.actions.statusChanged"));
    router.refresh();
  }

  async function removeDraft() {
    setBusy(true);
    const result = await deletePurchaseOrderDraft(po.id);
    setBusy(false);
    setConfirm(null);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.actions.deleted"));
    // Zurück zur Seite, von der man kam (z. B. der Lieferant); die gelöschte Seite fliegt aus dem Verlauf.
    router.replace(forgetBackPath(pathname) ?? purchaseOrdersHubHref());
  }

  const active = po.status !== "cancelled";
  const more = [
    ...(canWrite && po.status === "cancelled"
      ? [{ id: "reopen", label: t("purchaseOrders.actions.reopen"), onSelect: () => void changeStatus("sent") }]
      : []),
    ...(canWrite && active && po.status !== "draft"
      ? [{ id: "cancel", label: t("purchaseOrders.actions.cancel"), destructive: true, onSelect: () => setConfirm("cancel") }]
      : []),
    ...(canManage && po.status === "draft"
      ? [{ id: "delete", label: t("purchaseOrders.actions.deleteDraft"), destructive: true, onSelect: () => setConfirm("delete") }]
      : []),
  ];

  return (
    <>
      <Button type="button" variant="outline" onClick={() => window.open(`/api/finance/documents/preview?${query}`, "_blank", "noopener")}>
        {t("purchaseOrders.actions.preview")}
      </Button>
      <Button type="button" variant="outline" onClick={() => window.open(`/api/finance/documents/pdf?${query}`, "_blank", "noopener")}>
        {t("purchaseOrders.actions.pdf")}
      </Button>
      {canWrite && po.status === "sent" ? (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void changeStatus("confirmed")} data-po-confirm>
          {t("purchaseOrders.actions.confirm")}
        </Button>
      ) : null}
      {canWrite && (po.status === "sent" || po.status === "confirmed") ? (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void changeStatus("received")} data-po-receive>
          {t("purchaseOrders.actions.receive")}
        </Button>
      ) : null}
      {canWrite && active ? (
        <>
          <Button type="button" variant="default" onClick={() => setSendOpen(true)} data-po-send>
            {t("purchaseOrders.actions.send")}
          </Button>
          <FinanceDocumentSendDialog
            kind="purchase_order"
            documentId={po.id}
            typeLabel={t("financeMail.settings.kind.purchase_order")}
            open={sendOpen}
            onOpenChange={setSendOpen}
            onSent={() => router.refresh()}
          />
        </>
      ) : null}
      <DocumentMoreMenu actions={more} />
      <FinanceStatusConfirmDialog
        open={confirm !== null}
        busy={busy}
        title={t(confirm === "delete" ? "purchaseOrders.actions.deleteTitle" : "purchaseOrders.actions.cancelTitle", {
          number: po.number,
        })}
        description={t(
          confirm === "delete" ? "purchaseOrders.actions.deleteDescription" : "purchaseOrders.actions.cancelDescription",
        )}
        confirmLabel={t(confirm === "delete" ? "purchaseOrders.actions.deleteDraft" : "purchaseOrders.actions.cancel")}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === "delete") void removeDraft();
          else void changeStatus("cancelled").finally(() => setConfirm(null));
        }}
      />
    </>
  );
}
