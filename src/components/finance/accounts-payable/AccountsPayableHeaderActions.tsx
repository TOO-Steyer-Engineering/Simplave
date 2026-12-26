"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { markAccountsPayablePaid } from "@/app/(main)/dashboard/finance/finance-core-accounts-payable/[id]/actions";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

/** Kopf der Eingangsrechnung: „Als bezahlt markieren“. */
export function AccountsPayableHeaderActions({
  id,
  number,
  canMarkPaid,
}: {
  id: string;
  number: string;
  canMarkPaid: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!canMarkPaid) return null;

  async function confirm() {
    setBusy(true);
    const result = await markAccountsPayablePaid(id);
    setBusy(false);
    setOpen(false);
    if (!result.ok) {
      appToast.error(
        result.error === "forbidden"
          ? t("purchaseOrders.errors.forbidden")
          : t(`financeAccountsPayable.errors.${result.error}`),
      );
      return;
    }
    appToast.success(t("purchaseOrders.ap.markedPaid"));
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} data-ap-mark-paid>
        {t("purchaseOrders.ap.markPaid")}
      </Button>
      <FinanceStatusConfirmDialog
        open={open}
        busy={busy}
        title={t("purchaseOrders.ap.markPaidTitle", { number })}
        description={t("purchaseOrders.ap.markPaidDescription")}
        confirmLabel={t("purchaseOrders.ap.markPaid")}
        onCancel={() => setOpen(false)}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
