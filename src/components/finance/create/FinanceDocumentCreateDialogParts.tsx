"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { useT } from "@/i18n/useT";
import {
  formDialogContentClass,
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldFullClass,
  formDialogFieldLabelClass,
  formDialogFillBodyClass,
  formDialogFillFieldClass,
  formDialogFillGridScrollClass,
  formDialogFillSlotClass,
  formDialogFillTextareaClass,
  formDialogFooterClass,
  formDialogFormClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import {
  FINANCE_DOCUMENT_SUBJECT_MAX_LEN,
  filterFinanceLinkOptions,
  formatFinanceDocumentLinkLabel,
} from "@/lib/finance/finance-document-subject";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type FrameProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  error: string | null;
  errorPrefix: string;
  isPending: boolean;
  onCancel: () => void;
  submitLabel: string;
  onSubmit: (e: React.FormEvent) => void;
  children: ReactNode;
  /** Wächst in der Rest-Höhe unter dem Feld-Raster (typisch: interne Notizen). */
  fillAfter?: ReactNode;
};

export function FinanceDocumentCreateDialogFrame({
  open,
  onOpenChange,
  title,
  description,
  error,
  errorPrefix,
  isPending,
  onCancel,
  submitLabel,
  onSubmit,
  children,
  fillAfter,
}: FrameProps) {
  const t = useT();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form onSubmit={onSubmit} className={formDialogFormClass}>
          {fillAfter ? (
            <div className={formDialogFillBodyClass}>
              <div className={formDialogFillGridScrollClass}>
                <div className={formDialogGridClass}>{children}</div>
              </div>
              <div className={formDialogFillSlotClass}>{fillAfter}</div>
              {error ? (
                <p className="shrink-0 text-sm text-destructive">
                  {t(`${errorPrefix}.${error}`) === `${errorPrefix}.${error}` ? error : t(`${errorPrefix}.${error}`)}
                </p>
              ) : null}
            </div>
          ) : (
            <ModalDialogBody variant="form" innerClassName="gap-6">
              <div className={formDialogGridClass}>{children}</div>
              {error ? (
                <p className="mt-4 text-sm text-destructive">
                  {t(`${errorPrefix}.${error}`) === `${errorPrefix}.${error}` ? error : t(`${errorPrefix}.${error}`)}
                </p>
              ) : null}
            </ModalDialogBody>
          )}
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FinanceCreateFillTextareaField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className={formDialogFillFieldClass}>
      <span className={formDialogFieldLabelClass}>{label}</span>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={formDialogFillTextareaClass}
      />
    </label>
  );
}

export function FinanceCreateCustomerField({
  value,
  onChange,
  customers,
  required = true,
}: {
  value: string;
  onChange: (v: string) => void;
  customers: FinanceDocumentCreateFormOptions["customers"];
  required?: boolean;
}) {
  const t = useT();
  return (
    <label className={formDialogFieldFullClass}>
      <span className={formDialogFieldLabelClass}>{t("financeProformaInvoice.customer")}{required ? " *" : ""}</span>
      <NativeSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={formDialogControlClass}
      >
        <option value="" disabled>
          {t("common.selectPlaceholder")}
        </option>
        {customers.map((c) => {
          const number = c.customer_number?.trim();
          const label = number ? `${number} · ${c.name}` : c.name;
          return (
            <option key={c.id} value={c.id}>
              {label}
            </option>
          );
        })}
      </NativeSelect>
    </label>
  );
}

export function FinanceCreateSubjectField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
}) {
  const t = useT();
  return (
    <label className={formDialogFieldFullClass}>
      <span className={formDialogFieldLabelClass}>
        {t("finance.common.subject")} ({t("common.optional")})
      </span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={FINANCE_DOCUMENT_SUBJECT_MAX_LEN}
        placeholder={t("finance.common.subjectPlaceholder")}
        className={formDialogControlClass}
        aria-invalid={error ? true : undefined}
      />
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </label>
  );
}

export function FinanceCreateNumberField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className={formDialogFieldFullClass}>
      <span className={formDialogFieldLabelClass}>{label}</span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={formDialogControlClass}
      />
    </label>
  );
}

export function FinanceCreateOfferField({
  value,
  onChange,
  offers,
  customerId = "",
}: {
  value: string;
  onChange: (v: string) => void;
  offers: NonNullable<FinanceDocumentCreateFormOptions["offers"]>;
  customerId?: string;
}) {
  const t = useT();
  const visible = filterFinanceLinkOptions(offers, customerId, value);
  const disabled = !customerId;
  return (
    <label className={formDialogFieldFullClass}>
      <span className={formDialogFieldLabelClass}>
        {t("financeOffers.offerNumber")} ({t("common.optional")})
      </span>
      <NativeSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={formDialogControlClass}
        disabled={disabled}
      >
        <option value="">
          {disabled ? t("projects.form.linkChooseCustomerFirst") : t("common.none")}
        </option>
        {visible.map((o) => (
          <option key={o.id} value={o.id}>
            {formatFinanceDocumentLinkLabel(o.offer_number, o.subject)}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

export function FinanceCreateOrderField({
  value,
  onChange,
  orders,
  customerId = "",
}: {
  value: string;
  onChange: (v: string) => void;
  orders: NonNullable<FinanceDocumentCreateFormOptions["orders"]>;
  customerId?: string;
}) {
  const t = useT();
  const visible = customerId
    ? filterFinanceLinkOptions(orders, customerId, value)
    : orders;
  return (
    <label className={formDialogFieldFullClass}>
      <span className={formDialogFieldLabelClass}>
        {t("financeOrders.orderNumber")} ({t("common.optional")})
      </span>
      <NativeSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={formDialogControlClass}
      >
        <option value="">{t("common.none")}</option>
        {visible.map((o) => (
          <option key={o.id} value={o.id}>
            {formatFinanceDocumentLinkLabel(o.order_number, o.subject)}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

export function FinanceCreateInvoiceField({
  value,
  onChange,
  invoices,
  required = false,
  customerId,
}: {
  value: string;
  onChange: (v: string) => void;
  invoices: NonNullable<FinanceDocumentCreateFormOptions["invoices"]>;
  required?: boolean;
  customerId?: string;
}) {
  const t = useT();
  const filterByCustomer = customerId !== undefined;
  const visible = filterByCustomer
    ? filterFinanceLinkOptions(invoices, customerId, value)
    : invoices;
  const disabled = filterByCustomer && !customerId;
  return (
    <label className={formDialogFieldFullClass}>
      <span className={formDialogFieldLabelClass}>
        {t("financeInvoices.invoiceNumber")}{required ? " *" : ` (${t("common.optional")})`}
      </span>
      <NativeSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={formDialogControlClass}
        disabled={disabled}
      >
        {!required ? (
          <option value="">
            {disabled ? t("projects.form.linkChooseCustomerFirst") : t("common.none")}
          </option>
        ) : null}
        {required && !value ? (
          <option value="" disabled>
            {t("common.selectPlaceholder")}
          </option>
        ) : null}
        {visible.map((inv) => (
          <option key={inv.id} value={inv.id}>
            {formatFinanceDocumentLinkLabel(inv.invoice_number, inv.subject)}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

export function FinanceCreateCurrencyField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useT();
  return (
    <label className={formDialogFieldClass}>
      <span className={formDialogFieldLabelClass}>{t("financeReceipt.currency")}</span>
      <CurrencyCombobox
        value={value}
        onChange={onChange}
        className={formDialogControlClass}
      />
    </label>
  );
}

export function FinanceCreatePaymentMethodField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useT();
  return (
    <label className={formDialogFieldClass}>
      <span className={formDialogFieldLabelClass}>{t("financeReceipt.paymentMethodLabel")}</span>
      <NativeSelect value={value} onChange={(e) => onChange(e.target.value)} className={formDialogControlClass}>
        <option value="bank_transfer">{t("financeReceipt.paymentMethod.bankTransfer")}</option>
        <option value="cash">{t("financeReceipt.paymentMethod.cash")}</option>
        <option value="card">{t("financeReceipt.paymentMethod.card")}</option>
        <option value="other">{t("financeReceipt.paymentMethod.other")}</option>
      </NativeSelect>
    </label>
  );
}
