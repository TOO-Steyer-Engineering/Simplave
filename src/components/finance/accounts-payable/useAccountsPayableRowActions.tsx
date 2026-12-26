"use client";

import { useRouter } from "next/navigation";
import { CircleCheck, Copy, ExternalLink, Pencil, SquareArrowOutUpRight } from "lucide-react";
import { useState, type ReactNode } from "react";

import { markAccountsPayablePaid } from "@/app/(main)/dashboard/finance/finance-core-accounts-payable/[id]/actions";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { appToast } from "@/lib/ui/app-toast";

export type ApRowRef = { id: string; number: string | null; status: string };

/**
 * Rechtsklick-Menü einer Eingangsrechnung (Liste, Lieferant): Öffnen, Bearbeiten,
 * Als bezahlt markieren (mit Rückfrage), Nummer kopieren. `dialog` einmal rendern.
 */
export function useAccountsPayableRowActions({
  canWrite,
  onChanged,
}: {
  canWrite: boolean;
  onChanged?: () => void;
}): { actionsFor: (row: ApRowRef) => AppContextMenuAction[]; dialog: ReactNode } {
  const t = useT();
  const router = useRouter();
  const [target, setTarget] = useState<ApRowRef | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirmPaid() {
    if (!target) return;
    setBusy(true);
    const result = await markAccountsPayablePaid(target.id).catch(() => ({ ok: false as const, error: "creation_failed" }));
    setBusy(false);
    setTarget(null);
    if (!result.ok) {
      appToast.error(
        result.error === "forbidden"
          ? t("purchaseOrders.errors.forbidden")
          : t(`financeAccountsPayable.errors.${result.error}`),
      );
      return;
    }
    appToast.success(t("purchaseOrders.ap.markedPaid"));
    onChanged?.();
    router.refresh();
  }

  function actionsFor(row: ApRowRef): AppContextMenuAction[] {
    const href = Routes.finance.accountsPayableDetail(row.id);
    const editable = canWrite && (row.status === "draft" || row.status === "open");
    const payable = canWrite && (row.status === "draft" || row.status === "open" || row.status === "partially_paid");
    return [
      { id: "open", label: t("contextMenu.auto.open"), icon: <ExternalLink />, onSelect: () => router.push(href) },
      {
        id: "open-tab",
        label: t("contextMenu.auto.openNewTab"),
        icon: <SquareArrowOutUpRight />,
        onSelect: () => window.open(href, "_blank", "noopener"),
      },
      {
        id: "edit",
        label: t("purchaseOrders.vendorTab.edit"),
        icon: <Pencil />,
        hidden: !editable,
        onSelect: () => router.push(href),
      },
      {
        id: "paid",
        label: t("purchaseOrders.ap.markPaid"),
        icon: <CircleCheck />,
        separatorBefore: true,
        hidden: !payable,
        onSelect: () => setTarget(row),
      },
      {
        id: "copy",
        label: t("contextMenu.finance.copyNumber"),
        icon: <Copy />,
        separatorBefore: true,
        hidden: !row.number,
        onSelect: () =>
          void navigator.clipboard?.writeText(row.number ?? "").then(() => appToast.success(t("contextMenu.auto.copied"))),
      },
    ];
  }

  const dialog = (
    <FinanceStatusConfirmDialog
      open={target !== null}
      busy={busy}
      title={t("purchaseOrders.ap.markPaidTitle", { number: target?.number ?? "" })}
      description={t("purchaseOrders.ap.markPaidDescription")}
      confirmLabel={t("purchaseOrders.ap.markPaid")}
      onCancel={() => setTarget(null)}
      onConfirm={() => void confirmPaid()}
    />
  );

  return { actionsFor, dialog };
}
