"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { recordCoreInvoicePayment } from "@/app/(main)/dashboard/finance/_actions/core-invoice-payments";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import type { CoreInvoicePayments } from "@/lib/finance/core-invoice-payments.server";
import { appToast } from "@/lib/ui/app-toast";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";

const ERROR_KEYS: Record<string, string> = {
  amount_positive: "finance.invoices.payments.errors.amountPositive",
  amount_exceeds_open: "finance.invoices.payments.errors.amountExceedsOpen",
  invalid_date: "finance.invoices.payments.errors.invalidDate",
  invalid_status: "finance.invoices.payments.errors.invalidInvoiceStatus",
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Zahlungen einer Rechnung: Liste, „Vollständig bezahlt“ mit einem Klick, Teilzahlung. */
export function CoreInvoicePaymentsSection({
  payments,
  canWrite,
  money,
  date,
  onRecorded,
}: {
  payments: CoreInvoicePayments;
  canWrite: boolean;
  money: (minor: number) => string;
  date: (iso: string) => string;
  onRecorded?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [paymentDate, setPaymentDate] = useState(today());
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const canRecord = canWrite && (payments.status === "sent" || payments.status === "partial") && payments.openMinor > 0;

  function book(amountMinor: number | null) {
    startTransition(async () => {
      const res = await recordCoreInvoicePayment({
        invoiceId: payments.invoiceId,
        amountMinor,
        paymentDate,
        reference: reference.trim() || null,
      });
      if (!res.ok) {
        appToast.error(t(ERROR_KEYS[res.error] ?? "saveState.feedback.saveFailed"));
        return;
      }
      appToast.success(t("dashboard.notifications.live.paymentBooked"));
      setAmount("");
      setReference("");
      router.refresh();
      onRecorded?.();
    });
  }

  function bookPartial() {
    const value = Number(amount.replace(/\./g, "").replace(",", "."));
    if (!amount.trim() || !Number.isFinite(value)) {
      appToast.error(t("finance.invoices.payments.errors.amountInvalid"));
      return;
    }
    book(Math.round(value * 100));
  }

  return (
    <section className="space-y-3" data-core-invoice-payments>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{t("finance.invoices.payments.title")}</h2>
        <span className="text-sm text-[var(--shell-text-secondary)] tabular-nums">
          {t("finance.invoices.payments.openBalance")}: <b>{money(payments.openMinor)}</b>
        </span>
      </div>

      {payments.rows.length === 0 ? (
        <p className="m-0 text-sm text-[var(--shell-text-muted)]">{t("finance.invoices.payments.empty")}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] text-left text-xs text-[var(--shell-text-muted)]">
              <th className="py-1.5 pr-3 font-semibold">{t("finance.invoices.payments.colPaidAt")}</th>
              <th className="py-1.5 pr-3 text-right font-semibold">{t("finance.invoices.payments.colAmount")}</th>
              <th className="py-1.5 font-semibold">{t("finance.invoices.payments.colReference")}</th>
            </tr>
          </thead>
          <tbody>
            {payments.rows.map((row) => (
              <tr key={`${row.source}-${row.id}`} className="border-b border-[var(--shell-border-subtle)]">
                <td className="py-1.5 pr-3">{row.date ? date(row.date) : "—"}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{money(row.amountMinor)}</td>
                <td className="py-1.5 text-[var(--shell-text-secondary)]">{row.reference ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {canRecord ? (
        <div className="space-y-3 rounded-[6px] border border-[var(--shell-border-subtle)] p-3.5">
          <div className="grid gap-3 sm:grid-cols-[180px_160px_minmax(0,1fr)]">
            <label className="text-xs text-[var(--shell-text-muted)]">
              {t("finance.invoices.payments.dateLabel")}
              <DatePicker value={paymentDate} onChange={setPaymentDate} className="mt-1 w-full" disabled={pending} />
            </label>
            <label className="text-xs text-[var(--shell-text-muted)]">
              {t("finance.invoices.payments.amountLabel")}
              <Input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={t("finance.invoices.payments.amountPlaceholder")}
                disabled={pending}
                className="mt-1 h-9 text-sm text-[var(--shell-text-primary)]"
              />
            </label>
            <label className="text-xs text-[var(--shell-text-muted)]">
              {t("finance.invoices.payments.referenceLabel")}
              <Input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                disabled={pending}
                className="mt-1 h-9 text-sm text-[var(--shell-text-primary)]"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="default" disabled={pending} onClick={() => book(null)} data-core-pay-full>
              {t("finance.invoices.payments.payInFull", { amount: money(payments.openMinor) })}
            </Button>
            <Button type="button" variant="outline" disabled={pending || !amount.trim()} onClick={bookPartial} data-core-pay-partial>
              {t("finance.invoices.payments.submitPartial")}
            </Button>
          </div>
          <p className="m-0 text-xs text-[var(--shell-text-muted)]">{t("finance.invoices.payments.payInFullHint")}</p>
        </div>
      ) : null}
    </section>
  );
}
