"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { recordCoreInvoicePayment } from "@/app/(main)/dashboard/finance/_actions/core-invoice-payments";
import { cancelCoreInvoice, duplicateInvoice } from "@/app/(main)/dashboard/finance/_actions/invoice-duplicate";
import { deleteFinanceDraftDocument } from "@/app/(main)/dashboard/finance/_actions/finance-draft-delete";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { DocumentMoreMenu } from "@/components/finance/document-page/DocumentMoreMenu";
import { FinanceDocumentSendDialog } from "@/components/finance/FinanceDocumentSendDialog";
import { PaymentReminderDialog } from "@/components/finance/document-page/PaymentReminderDialog";
import { FinanceDocumentWorkbenchActions } from "@/components/finance/FinanceDocumentWorkbenchActions";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { forgetBackPath } from "@/lib/nav/back-history";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";

/** Aktionen im Kopf der Rechnungsseite, je nach Status. */
export function InvoiceHeaderActions({
  invoice,
  openMinor,
  reminderSummary,
  canWrite,
  canManage = false,
}: {
  invoice: { id: string; status: string; number?: string };
  openMinor: number;
  /** Kurzinfo im Fenster „Zahlungserinnerung“ (Kunde · offen · fällig seit). */
  reminderSummary?: string;
  canWrite: boolean;
  /** Entwürfe löschen nur mit finance.manage. */
  canManage?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [sendOpen, setSendOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const isDraft = invoice.status === "draft";
  const isOpen = invoice.status === "sent" || invoice.status === "partial";
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const searchParams = useSearchParams();

  // Aus der Detailansicht („Öffnen“ → Zahlungserinnerung erstellen) kommt ?reminder=1.
  useEffect(() => {
    if (searchParams.get("reminder") === "1" && canWrite && !isDraft) setReminderOpen(true);
  }, [searchParams, canWrite, isDraft]);

  function runConfirmed() {
    const what = confirm;
    startTransition(async () => {
      if (what === "delete") {
        const res = await deleteFinanceDraftDocument("invoice", invoice.id, { fromDetailPage: true });
        if (!res.ok) {
          appToast.error(t(res.error));
          setConfirm(null);
          return;
        }
        appToast.success(t("financeDrafts.deleted"));
        router.replace(forgetBackPath(window.location.pathname) ?? Routes.finance.invoicesCore);
        return;
      }
      const res = await cancelCoreInvoice(invoice.id);
      setConfirm(null);
      if (!res.ok) {
        appToast.error(t(res.error));
        return;
      }
      appToast.success(t("financeDocumentPage.cancelInvoice.done"));
      router.refresh();
    });
  }

  function payInFull() {
    startTransition(async () => {
      const res = await recordCoreInvoicePayment({
        invoiceId: invoice.id,
        amountMinor: null,
        paymentDate: new Date().toISOString().slice(0, 10),
      });
      if (!res.ok) {
        appToast.error(t("saveState.feedback.saveFailed"));
        return;
      }
      appToast.success(t("dashboard.notifications.live.paymentBooked"));
      router.refresh();
    });
  }

  function duplicate() {
    startTransition(async () => {
      const res = await duplicateInvoice(invoice.id);
      if (!res.ok) {
        appToast.error(t("financeDocumentPage.duplicateFailed"));
        return;
      }
      appToast.success(t("financeDocumentPage.duplicated"));
      router.push(`${Routes.finance.invoicesCore}/${res.invoiceId}`);
    });
  }

  return (
    <>
      <FinanceDocumentWorkbenchActions kind="invoice" documentId={invoice.id} status={invoice.status} canWrite={canWrite} />
      {canWrite && invoice.status !== "cancelled" ? (
        <>
          <Button
            type="button"
            variant={isDraft ? "default" : "outline"}
            onClick={() => setSendOpen(true)}
            data-invoice-send
          >
            {t("financeDocumentPage.send")}
          </Button>
          <FinanceDocumentSendDialog
            kind="invoice"
            documentId={invoice.id}
            typeLabel={t("financeMail.settings.kind.invoice")}
            open={sendOpen}
            onOpenChange={setSendOpen}
            onSent={() => router.refresh()}
          />
        </>
      ) : null}
      {canWrite ? (
        <Button type="button" variant="outline" disabled={pending} onClick={duplicate} data-invoice-duplicate>
          {t("financeDocumentPage.duplicate")}
        </Button>
      ) : null}
      {canWrite && isOpen && openMinor > 0 ? (
        <Button type="button" variant="default" disabled={pending} onClick={payInFull} data-invoice-pay-full-header>
          {t("financeDocumentPage.payInFull")}
        </Button>
      ) : null}
      {canWrite ? (
        <DocumentMoreMenu
          actions={[
            ...(!isDraft && invoice.status !== "cancelled"
              ? [
                  {
                    id: "payment-reminder",
                    label: t("financeDunning.createReminder"),
                    onSelect: () => setReminderOpen(true),
                  },
                  {
                    id: "dunning",
                    label: t("financeDocumentDetail.relatedCreate.dunning"),
                    // Ohne Stufe: die Seite schlägt die nächste nach den bisherigen Mahnbelegen vor.
                    onSelect: () => router.push(`${Routes.finance.dunningNew}?invoice_id=${invoice.id}`),
                  },
                  {
                    id: "credit-note",
                    label: t("financeDocumentDetail.relatedCreate.creditNote"),
                    onSelect: () => router.push(`${Routes.finance.creditNotes}/new`),
                  },
                ]
              : []),
            ...(invoice.status === "sent"
              ? [
                  {
                    id: "cancel",
                    label: t("financeDocumentPage.cancelInvoice.action"),
                    destructive: true,
                    disabled: pending,
                    onSelect: () => setConfirm("cancel"),
                  },
                ]
              : []),
            ...(isDraft && canManage
              ? [
                  {
                    id: "delete-draft",
                    label: t("financeDocumentPage.deleteDraft"),
                    destructive: true,
                    disabled: pending,
                    onSelect: () => setConfirm("delete"),
                  },
                ]
              : []),
          ]}
        />
      ) : null}
      {canWrite && !isDraft ? (
        <PaymentReminderDialog
          invoiceId={invoice.id}
          invoiceNumber={invoice.number ?? ""}
          summary={reminderSummary}
          open={reminderOpen}
          onOpenChange={setReminderOpen}
          onSent={() => router.refresh()}
        />
      ) : null}
      <FinanceStatusConfirmDialog
        open={confirm !== null}
        title={confirm === "delete" ? t("financeDrafts.deleteTitle") : t("financeDocumentPage.cancelInvoice.title")}
        description={
          confirm === "delete" ? t("financeDrafts.deleteDescription") : t("financeDocumentPage.cancelInvoice.description")
        }
        confirmLabel={confirm === "delete" ? t("financeDrafts.delete") : t("financeDocumentPage.cancelInvoice.action")}
        busy={pending}
        onConfirm={runConfirmed}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
