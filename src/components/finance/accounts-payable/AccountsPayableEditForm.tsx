"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { updateAccountsPayableEntry } from "@/app/(main)/dashboard/finance/finance-core-accounts-payable/[id]/actions";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

type Option = { id: string; label: string };
type EditableStatus = "draft" | "open" | "void";

/** Eingangsrechnung bearbeiten; nach der ersten Zahlung nur Projekt, Bestellung und Notiz. */
export function AccountsPayableEditForm({
  entry,
  locked,
  canWrite,
  projects,
  purchaseOrders,
}: {
  entry: {
    id: string;
    vendorName: string;
    vendorInvoiceNumber: string;
    issueDate: string;
    dueDate: string;
    amount: string;
    currencyCode: string;
    status: string;
    projectId: string | null;
    purchaseOrderId: string | null;
    notes: string | null;
  };
  locked: boolean;
  canWrite: boolean;
  projects: Option[];
  purchaseOrders: Option[];
}) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState({
    vendorInvoiceNumber: entry.vendorInvoiceNumber,
    issueDate: entry.issueDate,
    dueDate: entry.dueDate,
    amount: entry.amount,
    currencyCode: entry.currencyCode,
    status: (["draft", "open", "void"].includes(entry.status) ? entry.status : "open") as EditableStatus,
    projectId: entry.projectId ?? "",
    purchaseOrderId: entry.purchaseOrderId ?? "",
    notes: entry.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  const fieldsLocked = locked || !canWrite;

  function patch<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    setBusy(true);
    const result = await updateAccountsPayableEntry({
      id: entry.id,
      ...form,
      projectId: form.projectId || null,
      purchaseOrderId: form.purchaseOrderId || null,
      notes: form.notes || null,
    });
    setBusy(false);
    if (!result.ok) {
      appToast.error(
        result.error === "forbidden"
          ? t("purchaseOrders.errors.forbidden")
          : t(`financeAccountsPayable.errors.${result.error}`),
      );
      return;
    }
    appToast.success(t("purchaseOrders.ap.saved"));
    router.refresh();
  }

  const label = "mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]";

  return (
    <form
      className="space-y-4"
      data-ap-edit-form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="m-0 text-xs text-[var(--shell-text-secondary)]">
        {locked ? t("purchaseOrders.ap.lockedHint") : t("purchaseOrders.ap.editHint")}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className={label}>{t("purchaseOrders.vendor")}</span>
          <Input value={entry.vendorName} disabled />
        </div>
        <label className="block">
          <span className={label}>{t("purchaseOrders.ap.vendorInvoiceNumber")}</span>
          <Input
            value={form.vendorInvoiceNumber}
            disabled={fieldsLocked}
            required
            onChange={(e) => patch("vendorInvoiceNumber", e.target.value)}
          />
        </label>
        <div>
          <span className={label}>{t("purchaseOrders.ap.issueDate")}</span>
          <DatePicker value={form.issueDate} disabled={fieldsLocked} onChange={(v) => patch("issueDate", v)} />
        </div>
        <div>
          <span className={label}>{t("purchaseOrders.ap.dueDate")}</span>
          <DatePicker value={form.dueDate} disabled={fieldsLocked} onChange={(v) => patch("dueDate", v)} />
        </div>
        <label className="block">
          <span className={label}>{t("purchaseOrders.ap.amount")}</span>
          <Input
            value={form.amount}
            inputMode="decimal"
            disabled={fieldsLocked}
            required
            onChange={(e) => patch("amount", e.target.value)}
          />
        </label>
        <div>
          <span className={label}>{t("purchaseOrders.ap.currency")}</span>
          <CurrencyCombobox
            value={form.currencyCode}
            onChange={(v) => patch("currencyCode", v)}
            disabled={fieldsLocked}
            ariaLabel={t("purchaseOrders.ap.currency")}
          />
        </div>
        {locked ? null : (
          <label className="block">
            <span className={label}>{t("purchaseOrders.ap.status")}</span>
            <NativeSelect
              className="w-full"
              value={form.status}
              disabled={fieldsLocked}
              onChange={(e) => patch("status", e.target.value as EditableStatus)}
            >
              <option value="draft">{t("financeAccountsPayable.statusDraft")}</option>
              <option value="open">{t("financeAccountsPayable.statusOpen")}</option>
              <option value="void">{t("financeAccountsPayable.statusVoid")}</option>
            </NativeSelect>
          </label>
        )}
        <label className="block">
          <span className={label}>{t("purchaseOrders.ap.project")}</span>
          <NativeSelect
            className="w-full"
            value={form.projectId}
            disabled={!canWrite}
            onChange={(e) => patch("projectId", e.target.value)}
          >
            <option value="">{t("financeAccountsPayable.projectNotAllocated")}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="block">
          <span className={label}>{t("purchaseOrders.ap.purchaseOrder")}</span>
          <NativeSelect
            className="w-full"
            value={form.purchaseOrderId}
            disabled={!canWrite}
            onChange={(e) => patch("purchaseOrderId", e.target.value)}
          >
            <option value="">{t("purchaseOrders.ap.noPurchaseOrder")}</option>
            {purchaseOrders.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>{t("purchaseOrders.ap.notes")}</span>
          <Textarea rows={3} value={form.notes} disabled={!canWrite} onChange={(e) => patch("notes", e.target.value)} />
        </label>
      </div>
      {canWrite ? (
        <div className="flex justify-end">
          <Button type="submit" disabled={busy} data-ap-save>
            {t("purchaseOrders.ap.save")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
