"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import {
  createDeliveryNoteFromModal,
  createExpenseReceiptFromModal,
  createPaymentConfirmationFromModal,
  createProformaInvoiceFromModal,
  createReceiptFromModal,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-create-modal";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import {
  FinanceCreateCurrencyField,
  FinanceCreateCustomerField,
  FinanceCreateFillTextareaField,
  FinanceCreateNumberField,
  FinanceCreateOrderField,
  FinanceCreatePaymentMethodField,
  FinanceDocumentCreateDialogFrame,
} from "@/components/finance/create/FinanceDocumentCreateDialogParts";
import { useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
} from "@/lib/ui/dialog-form-patterns";

type DialogBaseProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: FinanceDocumentCreateFormOptions;
};

function useResetOnClose(open: boolean, reset: () => void) {
  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);
}

export function FinanceDeliveryNoteCreateDialog({ open, onOpenChange, options }: DialogBaseProps) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split("T")[0]);
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [shippingAddress, setShippingAddress] = useState("");
  const [notesInternal, setNotesInternal] = useState("");
  const [deliveryNoteNumber, setDeliveryNoteNumber] = useState("");

  const reset = () => {
    setError(null);
    setCustomerId("");
    setOrderId("");
    setDeliveryDate(new Date().toISOString().split("T")[0]);
    setIssueDate(new Date().toISOString().split("T")[0]);
    setShippingAddress("");
    setNotesInternal("");
    setDeliveryNoteNumber("");
  };
  useResetOnClose(open, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createDeliveryNoteFromModal({
        customer_id: customerId,
        order_id: orderId || null,
        delivery_date: deliveryDate,
        issue_date: issueDate,
        shipping_address: shippingAddress || null,
        notes_internal: notesInternal || null,
        delivery_note_number: deliveryNoteNumber,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeDeliveryNotes.newDeliveryNote")}
      error={error}
      errorPrefix="financeDeliveryNotes.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("common.create")}
      onSubmit={submit}
      fillAfter={
        <FinanceCreateFillTextareaField
          label={t("financeOrders.internalNotes")}
          value={notesInternal}
          onChange={setNotesInternal}
        />
      }
    >
      <FinanceCreateCustomerField value={customerId} onChange={setCustomerId} customers={options.customers} />
      {options.orders ? (
        <FinanceCreateOrderField value={orderId} onChange={setOrderId} orders={options.orders} />
      ) : null}
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeDeliveryNotes.deliveryDate")}</span>
        <DatePicker value={deliveryDate} onChange={setDeliveryDate} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeDeliveryNotes.issueDate")}</span>
        <DatePicker value={issueDate} onChange={setIssueDate} className={formDialogControlClass} />
      </label>
      <FinanceCreateNumberField
        label={`${t("financeDeliveryNotes.deliveryNoteNumber")} (${t("common.optional")})`}
        value={deliveryNoteNumber}
        onChange={setDeliveryNoteNumber}
        placeholder={t("financeDeliveryNotes.numberAutoHint")}
      />
      <label className={`${formDialogFieldClass} lg:col-span-2`}>
        <span className={formDialogFieldLabelClass}>{t("financeDeliveryNotes.shippingAddress")}</span>
        <Textarea value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} rows={2} />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceProformaInvoiceCreateDialog({ open, onOpenChange, options }: DialogBaseProps) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [proformaNumber, setProformaNumber] = useState("");
  const [amount, setAmount] = useState("");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [validUntil, setValidUntil] = useState("");
  const [notesInternal, setNotesInternal] = useState("");

  const reset = () => {
    setError(null);
    setCustomerId("");
    setProformaNumber("");
    setAmount("");
    setCurrencyCode(defaultCurrency);
    setIssueDate(new Date().toISOString().split("T")[0]);
    setValidUntil("");
    setNotesInternal("");
  };
  useResetOnClose(open, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createProformaInvoiceFromModal({
        customer_id: customerId,
        proforma_number: proformaNumber,
        amount,
        currency_code: currencyCode,
        issue_date: issueDate,
        valid_until: validUntil || null,
        notes_internal: notesInternal || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeProformaInvoice.newProformaInvoice")}
      error={error}
      errorPrefix="financeProformaInvoice.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("common.create")}
      onSubmit={submit}
      fillAfter={
        <FinanceCreateFillTextareaField
          label={t("financeOrders.internalNotes")}
          value={notesInternal}
          onChange={setNotesInternal}
        />
      }
    >
      <FinanceCreateCustomerField value={customerId} onChange={setCustomerId} customers={options.customers} />
      <FinanceCreateNumberField
        label={`${t("financeProformaInvoice.proformaNumber")} (${t("common.optional")})`}
        value={proformaNumber}
        onChange={setProformaNumber}
        placeholder={t("financeProformaInvoice.numberAutoHint")}
      />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeProformaInvoice.amount")} *</span>
        <Input
          type="number"
          step="0.01"
          min="0"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={formDialogControlClass}
        />
      </label>
      <FinanceCreateCurrencyField value={currencyCode} onChange={setCurrencyCode} />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeProformaInvoice.issueDate")}</span>
        <DatePicker value={issueDate} onChange={setIssueDate} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>
          {t("financeProformaInvoice.validUntil")} ({t("common.optional")})
        </span>
        <DatePicker value={validUntil} onChange={setValidUntil} className={formDialogControlClass} />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceReceiptCreateDialog({ open, onOpenChange }: Omit<DialogBaseProps, "options">) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [receiptNumber, setReceiptNumber] = useState("");
  const [payerName, setPayerName] = useState("");
  const [amount, setAmount] = useState("");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [referenceText, setReferenceText] = useState("");

  const reset = () => {
    setError(null);
    setReceiptNumber("");
    setPayerName("");
    setAmount("");
    setCurrencyCode(defaultCurrency);
    setPaymentMethod("bank_transfer");
    setIssueDate(new Date().toISOString().split("T")[0]);
    setReferenceText("");
  };
  useResetOnClose(open, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createReceiptFromModal({
        payer_name: payerName,
        amount,
        receipt_number: receiptNumber,
        currency_code: currencyCode,
        payment_method: paymentMethod,
        issue_date: issueDate,
        reference_text: referenceText || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeReceipt.newReceipt")}
      error={error}
      errorPrefix="financeReceipt.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("financeReceipt.createAction")}
      onSubmit={submit}
    >
      <FinanceCreateNumberField
        label={`${t("financeReceipt.receiptNumber")} (${t("common.optional")})`}
        value={receiptNumber}
        onChange={setReceiptNumber}
        placeholder={t("financeReceipt.numberAutoHint")}
      />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeReceipt.payer")} *</span>
        <Input required value={payerName} onChange={(e) => setPayerName(e.target.value)} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeReceipt.amount")} *</span>
        <Input
          type="number"
          step="0.01"
          min="0"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={formDialogControlClass}
        />
      </label>
      <FinanceCreateCurrencyField value={currencyCode} onChange={setCurrencyCode} />
      <FinanceCreatePaymentMethodField value={paymentMethod} onChange={setPaymentMethod} />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeReceipt.issueDate")}</span>
        <DatePicker value={issueDate} onChange={setIssueDate} className={formDialogControlClass} />
      </label>
      <label className={`${formDialogFieldClass} lg:col-span-2`}>
        <span className={formDialogFieldLabelClass}>{t("financeReceipt.referenceText")}</span>
        <Input
          value={referenceText}
          onChange={(e) => setReferenceText(e.target.value)}
          placeholder={t("financeReceipt.referenceTextPlaceholder")}
          className={formDialogControlClass}
        />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceExpenseReceiptCreateDialog({ open, onOpenChange }: Omit<DialogBaseProps, "options">) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expenseNumber, setExpenseNumber] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0]);
  const [category, setCategory] = useState("other");
  const [vendorName, setVendorName] = useState("");
  const [notesInternal, setNotesInternal] = useState("");

  const reset = () => {
    setError(null);
    setExpenseNumber("");
    setTitle("");
    setAmount("");
    setCurrencyCode(defaultCurrency);
    setExpenseDate(new Date().toISOString().split("T")[0]);
    setCategory("other");
    setVendorName("");
    setNotesInternal("");
  };
  useResetOnClose(open, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createExpenseReceiptFromModal({
        title,
        amount,
        expense_number: expenseNumber,
        currency_code: currencyCode,
        expense_date: expenseDate,
        category,
        vendor_name: vendorName || null,
        notes_internal: notesInternal || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeExpenseReceipt.newExpenseReceipt")}
      error={error}
      errorPrefix="financeExpenseReceipt.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("common.create")}
      onSubmit={submit}
      fillAfter={
        <FinanceCreateFillTextareaField
          label={t("financeOrders.internalNotes")}
          value={notesInternal}
          onChange={setNotesInternal}
        />
      }
    >
      <FinanceCreateNumberField
        label={`${t("financeExpenseReceipt.expenseNumber")} (${t("common.optional")})`}
        value={expenseNumber}
        onChange={setExpenseNumber}
        placeholder={t("financeExpenseReceipt.numberAutoHint")}
      />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeExpenseReceipt.titleLabel")} *</span>
        <Input required value={title} onChange={(e) => setTitle(e.target.value)} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeExpenseReceipt.amount")} *</span>
        <Input
          type="number"
          step="0.01"
          min="0"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={formDialogControlClass}
        />
      </label>
      <FinanceCreateCurrencyField value={currencyCode} onChange={setCurrencyCode} />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeExpenseReceipt.expenseDate")}</span>
        <DatePicker value={expenseDate} onChange={setExpenseDate} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeExpenseReceipt.categoryLabel")}</span>
        <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)} className={formDialogControlClass}>
          <option value="travel">{t("financeExpenseReceipt.category.travel")}</option>
          <option value="material">{t("financeExpenseReceipt.category.material")}</option>
          <option value="office">{t("financeExpenseReceipt.category.office")}</option>
          <option value="software">{t("financeExpenseReceipt.category.software")}</option>
          <option value="other">{t("financeExpenseReceipt.category.other")}</option>
        </NativeSelect>
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeExpenseReceipt.vendorName")}</span>
        <Input value={vendorName} onChange={(e) => setVendorName(e.target.value)} className={formDialogControlClass} />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinancePaymentConfirmationCreateDialog({ open, onOpenChange }: Omit<DialogBaseProps, "options">) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmationNumber, setConfirmationNumber] = useState("");
  const [payerName, setPayerName] = useState("");
  const [amount, setAmount] = useState("");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [referenceText, setReferenceText] = useState("");
  const [notesInternal, setNotesInternal] = useState("");

  const reset = () => {
    setError(null);
    setConfirmationNumber("");
    setPayerName("");
    setAmount("");
    setCurrencyCode(defaultCurrency);
    setPaymentMethod("bank_transfer");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setReferenceText("");
    setNotesInternal("");
  };
  useResetOnClose(open, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createPaymentConfirmationFromModal({
        payer_name: payerName,
        amount,
        confirmation_number: confirmationNumber,
        currency_code: currencyCode,
        payment_method: paymentMethod,
        payment_date: paymentDate,
        reference_text: referenceText || null,
        notes_internal: notesInternal || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financePaymentConfirmation.newPaymentConfirmation")}
      error={error}
      errorPrefix="financePaymentConfirmation.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("common.create")}
      onSubmit={submit}
      fillAfter={
        <FinanceCreateFillTextareaField
          label={t("financeOrders.internalNotes")}
          value={notesInternal}
          onChange={setNotesInternal}
        />
      }
    >
      <FinanceCreateNumberField
        label={`${t("financePaymentConfirmation.confirmationNumber")} (${t("common.optional")})`}
        value={confirmationNumber}
        onChange={setConfirmationNumber}
        placeholder={t("financePaymentConfirmation.numberAutoHint")}
      />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financePaymentConfirmation.payerName")} *</span>
        <Input required value={payerName} onChange={(e) => setPayerName(e.target.value)} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financePaymentConfirmation.amount")} *</span>
        <Input
          type="number"
          step="0.01"
          min="0"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={formDialogControlClass}
        />
      </label>
      <FinanceCreateCurrencyField value={currencyCode} onChange={setCurrencyCode} />
      <FinanceCreatePaymentMethodField value={paymentMethod} onChange={setPaymentMethod} />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financePaymentConfirmation.paymentDate")}</span>
        <DatePicker value={paymentDate} onChange={setPaymentDate} className={formDialogControlClass} />
      </label>
      <label className={`${formDialogFieldClass} lg:col-span-2`}>
        <span className={formDialogFieldLabelClass}>{t("financeReceipt.referenceText")}</span>
        <Input
          value={referenceText}
          onChange={(e) => setReferenceText(e.target.value)}
          placeholder={t("financeReceipt.referenceTextPlaceholder")}
          className={formDialogControlClass}
        />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}
