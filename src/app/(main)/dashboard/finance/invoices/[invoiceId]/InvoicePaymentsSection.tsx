"use client";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/useT";
import { recordInvoicePayment } from "../actions";
import { appToast } from "@/lib/ui/app-toast";
import { rememberToastSource } from "@/lib/notifications/live-toast-dedupe";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import {
  canRecordPaymentAgainstInvoiceStatus,
  invoiceTotalCents,
  type FinancePaymentRow,
} from "@/lib/finance/finance-payment-write";
import { formatCurrencyRegional, regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";

type InvoiceSlice = {
  id: string;
  status: string;
  total_cents: number | null;
  total: number | null;
  currency_code: string;
};

type Props = {
  invoice: InvoiceSlice;
  payments: FinancePaymentRow[];
  regionalSettings: EffectiveRegionalSettings;
  canRecord: boolean;
  onPaymentRecorded?: () => void;
  compact?: boolean;
};

function sumSucceededCents(payments: FinancePaymentRow[]): number {
  let s = 0;
  for (const p of payments) {
    if (p.status !== "succeeded") continue;
    s += Math.round(p.amount * 100);
  }
  return s;
}

export function InvoicePaymentsSection({
  invoice,
  payments,
  regionalSettings,
  canRecord,
  onPaymentRecorded,
  compact = false,
}: Props) {
  const t = useT();
  const fmt = regionalFormatters(regionalSettings);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amountStr, setAmountStr] = useState("");
  const [paidDate, setPaidDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");

  const totalCents = invoiceTotalCents(invoice);
  const paidCents = useMemo(() => sumSucceededCents(payments), [payments]);
  const openCents = Math.max(0, totalCents - paidCents);
  const showForm = canRecord && canRecordPaymentAgainstInvoiceStatus(invoice.status);

  function resolveErrorMessage(code: string): string {
    if (code.startsWith("finance.")) return t(code);
    return code;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(amountStr.replace(",", "."));
    if (!amountStr.trim() || !Number.isFinite(amount)) {
      window.alert(resolveErrorMessage("finance.invoices.payments.errors.amountInvalid"));
      return;
    }
    book(amount);
  }

  /** Ganzer offener Betrag mit dem gewählten Zahlungsdatum: ein Klick statt Betrag abtippen. */
  function payInFull() {
    if (openCents <= 0) return;
    book(openCents / 100);
  }

  function book(amount: number) {
    startTransition(async () => {
      const res = await recordInvoicePayment({
        invoice_id: invoice.id,
        amount,
        paid_date: paidDate,
        reference: reference.trim() || null,
      });
      if (!res.ok) {
        window.alert(resolveErrorMessage(res.error));
        return;
      }
      if (res.paymentId) {
        rememberToastSource(NOTIFICATION_SOURCE.FINANCE_PAYMENT_BOOKED, res.paymentId);
      }
      appToast.success(t("dashboard.notifications.live.paymentBooked"), {
        description: t("dashboard.notifications.live.paymentBookedBody"),
      });
      setAmountStr("");
      setReference("");
      router.refresh();
      onPaymentRecorded?.();
    });
  }

  return (
    <div
      className={
        compact
          ? "space-y-5 rounded-[5px] border border-border bg-muted/30 px-6 py-5"
          : "space-y-4 rounded-[5px] border bg-[var(--shell-card-bg)] p-4"
      }
    >
      <div>
        <h2 className="text-lg font-semibold text-[var(--shell-text-primary)]">{t("finance.invoices.payments.title")}</h2>
        <p className="text-sm text-[var(--shell-text-secondary)] mt-1">{t("finance.invoices.payments.intro")}</p>
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <div>
          <span className="text-[var(--shell-text-muted)]">{t("finance.invoices.payments.invoiceTotal")}: </span>
          <span className="font-medium tabular-nums">
            {formatCurrencyRegional(regionalSettings, totalCents, invoice.currency_code)}
          </span>
        </div>
        <div>
          <span className="text-[var(--shell-text-muted)]">{t("finance.invoices.payments.openBalance")}: </span>
          <span className="font-medium tabular-nums">
            {formatCurrencyRegional(regionalSettings, openCents, invoice.currency_code)}
          </span>
        </div>
      </div>

      {payments.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--color-neutral-100)]">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">{t("finance.invoices.payments.colPaidAt")}</th>
                <th className="px-3 py-2 font-medium">{t("finance.invoices.payments.colAmount")}</th>
                <th className="px-3 py-2 font-medium">{t("finance.invoices.payments.colStatus")}</th>
                <th className="px-3 py-2 font-medium">{t("finance.invoices.payments.colReference")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--shell-border-subtle)]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2 text-[var(--shell-text-secondary)]">
                    {p.paid_at ? fmt.date(p.paid_at) : "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {formatCurrencyRegional(regionalSettings, Math.round(p.amount * 100), p.currency_code)}
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-[var(--color-neutral-100)] px-2 py-0.5 text-xs">{p.status}</span>
                  </td>
                  <td className="px-3 py-2 text-[var(--shell-text-secondary)]">{p.reference ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("finance.invoices.payments.empty")}</p>
      )}

      {showForm ? (
        <form onSubmit={submit} className="space-y-3 border-t border-[var(--shell-border-subtle)] pt-4">
          <h3 className="text-sm font-medium">{t("finance.invoices.payments.recordTitle")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
                {t("finance.invoices.payments.amountLabel")}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="mt-1 w-full rounded-[5px] border border-input bg-[var(--shell-card-bg)] px-2 py-1.5 text-sm"
                placeholder={t("finance.invoices.payments.amountPlaceholder")}
                disabled={pending}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
                {t("finance.invoices.payments.dateLabel")}
              </label>
              <DatePicker
                value={paidDate}
                onChange={setPaidDate}
                required
                disabled={pending}
                aria-label={t("finance.invoices.payments.dateLabel")}
                className="mt-1 w-full"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
                {t("finance.invoices.payments.referenceLabel")}
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="mt-1 w-full rounded-[5px] border border-input bg-[var(--shell-card-bg)] px-2 py-1.5 text-sm"
                disabled={pending}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {openCents > 0 ? (
              <Button
                variant="default"
                size="sm"
                type="button"
                disabled={pending}
                onClick={payInFull}
                data-invoice-pay-full
              >
                {pending
                  ? t("finance.invoices.payments.saving")
                  : t("finance.invoices.payments.payInFull", {
                      amount: formatCurrencyRegional(regionalSettings, openCents, invoice.currency_code),
                    })}
              </Button>
            ) : null}
            <Button variant="outline" size="sm" type="submit" disabled={pending || !amountStr.trim()}>
              {t("finance.invoices.payments.submitPartial")}
            </Button>
          </div>
          <p className="m-0 text-xs text-[var(--shell-text-muted)]">{t("finance.invoices.payments.payInFullHint")}</p>
        </form>
      ) : (
        <p className="text-xs text-[var(--shell-text-muted)] border-t border-[var(--shell-border-subtle)] pt-3">
          {!canRecord
            ? t("finance.invoices.payments.noWritePermission")
            : t("finance.invoices.payments.cannotRecordStatus")}
        </p>
      )}
    </div>
  );
}
