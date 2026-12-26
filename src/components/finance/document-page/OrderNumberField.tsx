"use client";

import { updateOrderNumber } from "@/app/(main)/dashboard/finance/finance-core-orders/[orderId]/actions";
import { DocumentNumberField } from "@/components/finance/document-page/DocumentNumberField";
import { useT } from "@/i18n/useT";

export function OrderNumberField({ orderId, initial }: { orderId: string; initial: string }) {
  const t = useT();
  return (
    <DocumentNumberField
      initial={initial}
      save={(next) => updateOrderNumber(orderId, next)}
      savedMessage={t("financeOrders.numberEdit.saved")}
    />
  );
}
