"use client";

import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { useT } from "@/i18n/useT";

/** Rückfrage vor „Abgelehnt“: der Status lässt sich danach nicht mehr zurücksetzen. */
export function OfferRejectConfirmDialog({
  offerNumber,
  open,
  busy = false,
  onConfirm,
  onCancel,
}: {
  offerNumber: string;
  open: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  return (
    <FinanceStatusConfirmDialog
      open={open}
      busy={busy}
      title={t("financeOffers.listStatus.rejectTitle", { number: offerNumber })}
      description={t("financeOffers.listStatus.rejectDescription")}
      confirmLabel={t("financeOffers.listStatus.rejectConfirm")}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
