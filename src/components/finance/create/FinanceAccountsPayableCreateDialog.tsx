"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { createAccountsPayableFromModal } from "@/app/(main)/dashboard/finance/finance-core-accounts-payable/new/actions";
import {
  FinanceCreateCurrencyField,
  FinanceCreateFillTextareaField,
  FinanceDocumentCreateDialogFrame,
} from "@/components/finance/create/FinanceDocumentCreateDialogParts";
import { useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import {
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldFullClass,
  formDialogFieldLabelClass,
} from "@/lib/ui/dialog-form-patterns";
import { Routes } from "@/lib/routes";

export type AccountsPayableCreateVendorOption = {
  id: string;
  name: string;
  vendor_number: string | null;
};

export type AccountsPayableCreateProjectOption = {
  id: string;
  code: string | null;
  name: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendors: AccountsPayableCreateVendorOption[];
  projects: AccountsPayableCreateProjectOption[];
  /** Vorbelegter Lieferant (Lieferantenseite „Eingangsrechnung erfassen“). */
  initialVendorId?: string;
};

function projectLabel(p: AccountsPayableCreateProjectOption) {
  const code = p.code?.trim() ?? "";
  const name = p.name?.trim() ?? "";
  return [code, name].filter((x) => x.length > 0).join(" — ") || p.id;
}

export function FinanceAccountsPayableCreateDialog({ open, onOpenChange, vendors, projects, initialVendorId }: Props) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [vendorId, setVendorId] = useState(initialVendorId ?? "");
  const [vendorInvoiceNumber, setVendorInvoiceNumber] = useState("");
  const [status, setStatus] = useState("open");
  const today = () => new Date().toISOString().slice(0, 10);
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [amount, setAmount] = useState("");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [projectId, setProjectId] = useState("");
  const [notes, setNotes] = useState("");

  const reset = () => {
    setError(null);
    setVendorId(initialVendorId ?? "");
    setVendorInvoiceNumber("");
    setStatus("open");
    setIssueDate(today());
    setDueDate(today());
    setAmount("");
    setCurrencyCode(defaultCurrency);
    setProjectId("");
    setNotes("");
  };

  useEffect(() => {
    if (!open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Schließen zurücksetzen
  }, [open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createAccountsPayableFromModal({
        vendor_id: vendorId,
        vendor_invoice_number: vendorInvoiceNumber,
        issue_date: issueDate,
        due_date: dueDate,
        amount,
        currency_code: currencyCode,
        status,
        notes: notes || null,
        project_id: projectId || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.push(Routes.finance.accountsPayableDetail(result.id));
      router.refresh();
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeAccountsPayable.newEntry")}
      description={t("financeAccountsPayable.newSubtitle")}
      error={error}
      errorPrefix="financeAccountsPayable.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("financeAccountsPayable.save")}
      onSubmit={submit}
      fillAfter={
        <FinanceCreateFillTextareaField
          label={t("financeAccountsPayable.notes")}
          value={notes}
          onChange={setNotes}
        />
      }
    >
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("financeAccountsPayable.vendor")} *</span>
        <NativeSelect
          required
          value={vendorId}
          onChange={(e) => setVendorId(e.target.value)}
          className={formDialogControlClass}
        >
          <option value="">{t("financeAccountsPayable.vendorPlaceholder")}</option>
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.vendor_number ? `${v.vendor_number} · ${v.name}` : v.name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>
          {t("financeAccountsPayable.vendorInvoiceNumber")} *
        </span>
        <Input
          required
          value={vendorInvoiceNumber}
          onChange={(e) => setVendorInvoiceNumber(e.target.value)}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("financeAccountsPayable.status")}</span>
        <NativeSelect
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={formDialogControlClass}
        >
          <option value="draft">{t("financeAccountsPayable.statusDraft")}</option>
          <option value="open">{t("financeAccountsPayable.statusOpen")}</option>
        </NativeSelect>
      </label>
      <div className={formDialogDatePairClass}>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("financeAccountsPayable.issueDate")} *</span>
          <DatePicker
            required
            value={issueDate}
            onChange={setIssueDate}
            className={formDialogControlClass}
          />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("financeAccountsPayable.dueDate")} *</span>
          <DatePicker
            required
            value={dueDate}
            onChange={setDueDate}
            className={formDialogControlClass}
          />
        </label>
      </div>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeAccountsPayable.amount")} *</span>
        <Input
          type="number"
          step="0.01"
          min="0.01"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={formDialogControlClass}
        />
      </label>
      <FinanceCreateCurrencyField value={currencyCode} onChange={setCurrencyCode} />
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>
          {t("financeAccountsPayable.projectAllocationOptional")}
        </span>
        <span className="text-xs text-muted-foreground">
          {t("financeAccountsPayable.projectAllocationHint")}
        </span>
        <NativeSelect
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className={formDialogControlClass}
        >
          <option value="">{t("financeAccountsPayable.projectNotAllocated")}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {projectLabel(p)}
            </option>
          ))}
        </NativeSelect>
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}
