"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { updateOrderCustomerReference } from "@/app/(main)/dashboard/finance/_actions/offer-order-split";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

/** Bestellnummer und -datum des Kunden an der Auftragsbestätigung; speichert beim Verlassen. */
export function OrderCustomerReferenceField({
  orderId,
  initialNumber,
  initialDate,
  canWrite,
  formatDate,
}: {
  orderId: string;
  initialNumber: string | null;
  initialDate: string | null;
  canWrite: boolean;
  formatDate: (iso: string) => string;
}) {
  const t = useT();
  const router = useRouter();
  const [number, setNumber] = useState(initialNumber ?? "");
  const [date, setDate] = useState(initialDate ?? "");
  useEffect(() => setNumber(initialNumber ?? ""), [initialNumber]);
  useEffect(() => setDate(initialDate ?? ""), [initialDate]);

  async function save(nextNumber: string, nextDate: string) {
    if (nextNumber === (initialNumber ?? "") && nextDate === (initialDate ?? "")) return;
    const res = await updateOrderCustomerReference({ orderId, customerOrderNumber: nextNumber, customerOrderDate: nextDate || null });
    if (!res.ok) {
      appToast.error(t("saveState.feedback.saveFailed"));
      return;
    }
    router.refresh();
  }

  if (!canWrite) {
    return (
      <div>
        <span className="text-[var(--shell-text-muted)]">{t("financeOrders.customerOrder.label")}:</span>{" "}
        {initialNumber ?? "—"}
        {initialDate ? ` ${t("financeOrders.customerOrder.from")} ${formatDate(initialDate)}` : ""}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[1fr_auto] gap-2" data-order-customer-reference>
      <label className="text-[var(--shell-text-muted)]">
        {t("financeOrders.customerOrder.number")}
        <Input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          onBlur={() => void save(number.trim(), date)}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          placeholder="4500123456"
          className="mt-1 h-8 text-sm text-[var(--shell-text-primary)]"
        />
      </label>
      <label className="text-[var(--shell-text-muted)]">
        {t("financeOrders.customerOrder.date")}
        <Input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            void save(number.trim(), e.target.value);
          }}
          className="mt-1 h-8 text-sm text-[var(--shell-text-primary)]"
        />
      </label>
    </div>
  );
}
