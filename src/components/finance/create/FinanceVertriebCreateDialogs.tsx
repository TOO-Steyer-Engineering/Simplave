"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import {
  createCreditNoteFromModal,
  createDunningFromModal,
  createInvoiceFromModal,
  createOfferFromModal,
  createOrderFromModal,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-create-modal";
import type {
  FinanceDocumentCreateDefaults,
  FinanceDocumentCreateFormOptions,
  FinanceDocumentCreateResult,
} from "@/lib/finance/finance-document-create-types";
import {
  FinanceCreateCurrencyField,
  FinanceCreateCustomerField,
  FinanceCreateFillTextareaField,
  FinanceCreateInvoiceField,
  FinanceCreateNumberField,
  FinanceCreateOfferField,
  FinanceCreateOrderField,
  FinanceCreateSubjectField,
  FinanceDocumentCreateDialogFrame,
} from "@/components/finance/create/FinanceDocumentCreateDialogParts";
import { useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import { nextFinanceLinkIdAfterCustomerChange } from "@/lib/finance/finance-document-subject";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { financeCoreDocumentCreatedHref } from "@/lib/documents/entity-document-context";
import {
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldFullClass,
  formDialogFieldLabelClass,
} from "@/lib/ui/dialog-form-patterns";

type DialogBaseProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: FinanceDocumentCreateFormOptions;
  defaults?: FinanceDocumentCreateDefaults;
  onCreated?: (result: { id: string; kind: FinanceCoreDocumentKind }) => void;
};

function useDialogFormLifecycle(
  open: boolean,
  defaults: FinanceDocumentCreateDefaults | undefined,
  applyDefaults: (defaults: FinanceDocumentCreateDefaults) => void,
  reset: () => void,
) {
  useEffect(() => {
    if (open && defaults) {
      applyDefaults(defaults);
    } else if (!open) {
      reset();
    }
  }, [open, defaults, applyDefaults, reset]);
}

function useCreateSubmit(
  kind: FinanceCoreDocumentKind,
  onOpenChange: (open: boolean) => void,
  onCreated?: DialogBaseProps["onCreated"],
) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submitResult = useCallback(
    (result: FinanceDocumentCreateResult) => {
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      if (onCreated) {
        onCreated({ id: result.id, kind });
      } else {
        router.push(financeCoreDocumentCreatedHref(kind, result.id));
      }
      router.refresh();
    },
    [kind, onCreated, onOpenChange, router],
  );

  return { isPending, startTransition, error, setError, submitResult };
}

export function FinanceOrderCreateDialog({
  open,
  onOpenChange,
  options,
  defaults,
  onCreated,
}: DialogBaseProps) {
  const t = useT();
  const { isPending, startTransition, error, setError, submitResult } = useCreateSubmit(
    "order",
    onOpenChange,
    onCreated,
  );
  const [customerId, setCustomerId] = useState("");
  const [offerId, setOfferId] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [notesInternal, setNotesInternal] = useState("");

  const reset = useCallback(() => {
    setError(null);
    setCustomerId("");
    setOfferId("");
    setOrderNumber("");
    setSubject("");
    setNotesInternal("");
  }, [setError]);

  const applyDefaults = useCallback(
    (d: FinanceDocumentCreateDefaults) => {
      if (d.customerId) setCustomerId(d.customerId);
      if (d.offerId) setOfferId(d.offerId);
      if (d.notesInternal) setNotesInternal(d.notesInternal);
    },
    [],
  );

  useDialogFormLifecycle(open, defaults, applyDefaults, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      submitResult(
        await createOrderFromModal({
          customer_id: customerId,
          offer_id: offerId || null,
          order_number: orderNumber,
          subject,
          notes_internal: notesInternal || null,
        }),
      );
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeOrders.newOrder")}
      description={t("financeOrders.subtitle")}
      error={error}
      errorPrefix="financeOrders.errors"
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
      <FinanceCreateCustomerField
        value={customerId}
        onChange={(next) => {
          setCustomerId(next);
          setOfferId(nextFinanceLinkIdAfterCustomerChange(options.offers ?? [], next, offerId));
        }}
        customers={options.customers}
      />
      {options.offers ? (
        <FinanceCreateOfferField
          value={offerId}
          onChange={setOfferId}
          offers={options.offers}
          customerId={customerId}
        />
      ) : null}
      <FinanceCreateNumberField
        label={`${t("financeOrders.orderNumber")} (${t("common.optional")})`}
        value={orderNumber}
        onChange={setOrderNumber}
        placeholder={t("financeOrders.numberAutoHint")}
      />
      <FinanceCreateSubjectField value={subject} onChange={setSubject} />
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceOfferCreateDialog({
  open,
  onOpenChange,
  options,
  defaults,
  onCreated,
}: DialogBaseProps) {
  const t = useT();
  const { isPending, startTransition, error, setError, submitResult } = useCreateSubmit(
    "offer",
    onOpenChange,
    onCreated,
  );
  const defaultCurrency = useDefaultCurrencyCode();
  const [customerId, setCustomerId] = useState("");
  const [offerNumber, setOfferNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [notesInternal, setNotesInternal] = useState("");
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });

  const reset = useCallback(() => {
    setError(null);
    setCustomerId("");
    setOfferNumber("");
    setSubject("");
    setNotesInternal("");
    setCurrencyCode(defaultCurrency);
    const d = new Date();
    d.setDate(d.getDate() + 30);
    setValidUntil(d.toISOString().slice(0, 10));
  }, [defaultCurrency, setError]);

  const applyDefaults = useCallback(
    (d: FinanceDocumentCreateDefaults) => {
      if (d.customerId) setCustomerId(d.customerId);
      if (d.notesInternal) setNotesInternal(d.notesInternal);
    },
    [],
  );

  useDialogFormLifecycle(open, defaults, applyDefaults, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      submitResult(
        await createOfferFromModal({
          customer_id: customerId,
          offer_number: offerNumber,
          subject,
          notes_internal: notesInternal || null,
          valid_until: validUntil || null,
          currency_code: currencyCode,
        }),
      );
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeOffers.newOffer")}
      description={t("financeOffers.subtitle")}
      error={error}
      errorPrefix="financeOffers.errors"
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
        label={`${t("financeOffers.offerNumber")} (${t("common.optional")})`}
        value={offerNumber}
        onChange={setOfferNumber}
        placeholder={t("financeOffers.numberAutoHint")}
      />
      <FinanceCreateSubjectField value={subject} onChange={setSubject} />
      <div className={formDialogDatePairClass}>
        <FinanceCreateCurrencyField value={currencyCode} onChange={setCurrencyCode} />
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>
            {t("finance.validUntil")} ({t("common.optional")})
          </span>
          <DatePicker value={validUntil} onChange={setValidUntil} className={formDialogControlClass} />
        </label>
      </div>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceInvoiceCreateDialog({
  open,
  onOpenChange,
  options,
  defaults,
  onCreated,
}: DialogBaseProps) {
  const t = useT();
  const { isPending, startTransition, error, setError, submitResult } = useCreateSubmit(
    "invoice",
    onOpenChange,
    onCreated,
  );
  const [customerId, setCustomerId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notesInternal, setNotesInternal] = useState("");

  const reset = useCallback(() => {
    setError(null);
    setCustomerId("");
    setOrderId("");
    setInvoiceNumber("");
    setSubject("");
    const today = new Date().toISOString().slice(0, 10);
    setInvoiceDate(today);
    setDueDate(today);
    setNotesInternal("");
  }, [setError]);

  const applyDefaults = useCallback(
    (d: FinanceDocumentCreateDefaults) => {
      if (d.customerId) setCustomerId(d.customerId);
      if (d.orderId) setOrderId(d.orderId);
      if (d.notesInternal) setNotesInternal(d.notesInternal);
    },
    [],
  );

  useDialogFormLifecycle(open, defaults, applyDefaults, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      submitResult(
        await createInvoiceFromModal({
          customer_id: customerId,
          invoice_number: invoiceNumber,
          subject,
          notes_internal: notesInternal || null,
          invoice_date: invoiceDate,
          due_date: dueDate,
          order_id: orderId || null,
        }),
      );
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeInvoices.newInvoice")}
      description={t("financeInvoices.subtitle")}
      error={error}
      errorPrefix="financeInvoices.errors"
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
      <FinanceCreateCustomerField
        value={customerId}
        onChange={(next) => {
          setCustomerId(next);
          setOrderId(nextFinanceLinkIdAfterCustomerChange(options.orders ?? [], next, orderId));
        }}
        customers={options.customers}
      />
      {options.orders ? (
        <FinanceCreateOrderField
          value={orderId}
          onChange={(next) => {
            setOrderId(next);
            const order = options.orders?.find((o) => o.id === next);
            if (order?.customer_id) setCustomerId(order.customer_id);
          }}
          orders={options.orders}
          customerId={customerId}
        />
      ) : null}
      <FinanceCreateNumberField
        label={`${t("financeInvoices.invoiceNumber")} (${t("common.optional")})`}
        value={invoiceNumber}
        onChange={setInvoiceNumber}
        placeholder={t("financeInvoices.numberAutoHint")}
      />
      <FinanceCreateSubjectField value={subject} onChange={setSubject} />
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("financeInvoices.invoiceDate")}</span>
        <DatePicker value={invoiceDate} onChange={setInvoiceDate} className={formDialogControlClass} />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("finance.dueDate")}</span>
        <DatePicker value={dueDate} onChange={setDueDate} className={formDialogControlClass} />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceCreditNoteCreateDialog({
  open,
  onOpenChange,
  options,
  defaults,
  onCreated,
}: DialogBaseProps) {
  const t = useT();
  const { isPending, startTransition, error, setError, submitResult } = useCreateSubmit(
    "credit_note",
    onOpenChange,
    onCreated,
  );
  const [customerId, setCustomerId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [creditNoteNumber, setCreditNoteNumber] = useState("");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");

  const reset = useCallback(() => {
    setError(null);
    setCustomerId("");
    setInvoiceId("");
    setCreditNoteNumber("");
    setReason("");
    setAmount("");
  }, [setError]);

  const applyDefaults = useCallback(
    (d: FinanceDocumentCreateDefaults) => {
      if (d.customerId) setCustomerId(d.customerId);
      if (d.invoiceId) setInvoiceId(d.invoiceId);
    },
    [],
  );

  useDialogFormLifecycle(open, defaults, applyDefaults, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      submitResult(
        await createCreditNoteFromModal({
          customer_id: customerId,
          invoice_id: invoiceId || null,
          credit_note_number: creditNoteNumber,
          reason: reason || null,
          amount: amount || null,
        }),
      );
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeCreditNotes.newCreditNote")}
      description={t("financeCreditNotes.subtitle")}
      error={error}
      errorPrefix="financeCreditNotes.errors"
      isPending={isPending}
      onCancel={() => onOpenChange(false)}
      submitLabel={t("common.create")}
      onSubmit={submit}
      fillAfter={
        <FinanceCreateFillTextareaField
          label={t("financeCreditNotes.reason")}
          value={reason}
          onChange={setReason}
        />
      }
    >
      <FinanceCreateCustomerField
        value={customerId}
        onChange={(next) => {
          setCustomerId(next);
          setInvoiceId(nextFinanceLinkIdAfterCustomerChange(options.invoices ?? [], next, invoiceId));
        }}
        customers={options.customers}
      />
      {options.invoices ? (
        <FinanceCreateInvoiceField
          value={invoiceId}
          onChange={setInvoiceId}
          invoices={options.invoices}
          customerId={customerId}
        />
      ) : null}
      <FinanceCreateNumberField
        label={`${t("financeCreditNotes.creditNoteNumber")} (${t("common.optional")})`}
        value={creditNoteNumber}
        onChange={setCreditNoteNumber}
        placeholder={t("financeCreditNotes.numberAutoHint")}
      />
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("finance.gross")}</span>
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          type="number"
          step="0.01"
          min="0"
          className={formDialogControlClass}
        />
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}

export function FinanceDunningCreateDialog({
  open,
  onOpenChange,
  options,
  defaults,
  onCreated,
}: DialogBaseProps) {
  const t = useT();
  const { isPending, startTransition, error, setError, submitResult } = useCreateSubmit(
    "dunning",
    onOpenChange,
    onCreated,
  );
  const [invoiceId, setInvoiceId] = useState("");
  const [dunningLevel, setDunningLevel] = useState("1");
  const [dueDate, setDueDate] = useState(new Date().toISOString().split("T")[0]);
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [outstandingAmount, setOutstandingAmount] = useState("");
  const [feeAmount, setFeeAmount] = useState("");
  const [dunningNumber, setDunningNumber] = useState("");
  const [notesInternal, setNotesInternal] = useState("");

  const reset = useCallback(() => {
    setError(null);
    setInvoiceId("");
    setDunningLevel("1");
    setDueDate(new Date().toISOString().split("T")[0]);
    setIssueDate(new Date().toISOString().split("T")[0]);
    setOutstandingAmount("");
    setFeeAmount("");
    setDunningNumber("");
    setNotesInternal("");
  }, [setError]);

  const applyDefaults = useCallback(
    (d: FinanceDocumentCreateDefaults) => {
      if (d.invoiceId) setInvoiceId(d.invoiceId);
      if (d.notesInternal) setNotesInternal(d.notesInternal);
    },
    [],
  );

  useDialogFormLifecycle(open, defaults, applyDefaults, reset);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      submitResult(
        await createDunningFromModal({
          invoice_id: invoiceId,
          dunning_level: Number.isNaN(parseInt(dunningLevel, 10)) ? 1 : parseInt(dunningLevel, 10),
          due_date: dueDate,
          issue_date: issueDate,
          outstanding_amount: outstandingAmount,
          fee_amount: feeAmount,
          dunning_number: dunningNumber,
          notes_internal: notesInternal || null,
        }),
      );
    });
  };

  return (
    <FinanceDocumentCreateDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("financeDunning.newDunning")}
      description={t("financeDunning.subtitle")}
      error={error}
      errorPrefix="financeDunning.errors"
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
      {options.invoices ? (
        <FinanceCreateInvoiceField
          value={invoiceId}
          onChange={setInvoiceId}
          invoices={options.invoices}
          required
        />
      ) : null}
      <FinanceCreateNumberField
        label={`${t("financeDunning.dunningNumber")} (${t("common.optional")})`}
        value={dunningNumber}
        onChange={setDunningNumber}
        placeholder={t("financeDunning.numberAutoHint")}
      />
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("financeDunning.level")}</span>
        <NativeSelect
          value={dunningLevel}
          onChange={(e) => setDunningLevel(e.target.value)}
          className={formDialogControlClass}
        >
          <option value="0">{t("financeDunning.levelReminder")}</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
        </NativeSelect>
      </label>
      <div className={formDialogDatePairClass}>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("financeDunning.dueDate")}</span>
          <DatePicker value={dueDate} onChange={setDueDate} className={formDialogControlClass} />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("financeDunning.issueDate")}</span>
          <DatePicker value={issueDate} onChange={setIssueDate} className={formDialogControlClass} />
        </label>
      </div>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>
          {t("financeDunning.outstandingAmount")} ({t("common.optional")})
        </span>
        <Input
          type="number"
          step="0.01"
          min="0"
          value={outstandingAmount}
          onChange={(e) => setOutstandingAmount(e.target.value)}
          placeholder={t("financeDunning.outstandingHint")}
          className={formDialogControlClass}
        />
        <span className="text-xs text-muted-foreground">{t("financeDunning.outstandingHint")}</span>
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>
          {t("financeDunning.feeAmount")} ({t("common.optional")})
        </span>
        <Input
          type="number"
          step="0.01"
          min="0"
          value={feeAmount}
          onChange={(e) => setFeeAmount(e.target.value)}
          placeholder={t("financeDunning.feeAmountHint")}
          className={formDialogControlClass}
        />
        <span className="text-xs text-muted-foreground">{t("financeDunning.feeAmountHint")}</span>
      </label>
    </FinanceDocumentCreateDialogFrame>
  );
}
