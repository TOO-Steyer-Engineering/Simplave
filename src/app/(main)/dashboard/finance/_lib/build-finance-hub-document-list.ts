import { Routes } from "@/lib/routes";
import type { RegionalFormatters } from "@/lib/regional";
import type {
  FinanceHubDocumentBrowseRow,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";

function formatDate(fmt: RegionalFormatters, value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = fmt.date(value);
  return parsed || "—";
}

function formatCurrency(
  fmt: RegionalFormatters,
  minor: number,
  currencyCode: string,
): string {
  return fmt.currency(minor, currencyCode);
}

export type DeliveryNoteListRow = FinanceHubDocumentBrowseRow & {
  delivery_date: string | null;
  issue_date: string | null;
  shipping_address: string | null;
};

type DeliveryNoteDbRow = {
  id: string;
  delivery_note_number: string;
  status: string;
  delivery_date: string | null;
  issue_date: string | null;
  shipping_address: string | null;
  customers?: { name: string } | { name: string }[] | null;
};

function customerNameFromJoin(
  customers: DeliveryNoteDbRow["customers"],
): string | null {
  if (!customers) return null;
  if (Array.isArray(customers)) return customers[0]?.name ?? null;
  return customers.name ?? null;
}

export function buildDeliveryNoteList(
  rows: DeliveryNoteDbRow[],
  fmt: RegionalFormatters,
): { rows: DeliveryNoteListRow[]; viewById: Record<string, FinanceHubDocumentViewData> } {
  const viewById: Record<string, FinanceHubDocumentViewData> = {};
  const list: DeliveryNoteListRow[] = rows.map((row) => {
    const customerName = customerNameFromJoin(row.customers);
    const displayName = customerName ?? row.shipping_address?.trim() ?? row.delivery_note_number;
    const detailHref = `${Routes.finance.deliveryNotes}/${row.id}`;
    viewById[row.id] = {
      id: row.id,
      documentNumber: row.delivery_note_number,
      displayName,
      status: row.status,
      detailHref,
      titleKey: "financeDeliveryNotes.title",
      statusLabelPrefix: "financeDeliveryNotes.status.",
      fields: [
        { labelKey: "financeDeliveryNotes.deliveryNoteNumber", value: row.delivery_note_number },
        { labelKey: "financeProformaInvoice.customer", value: customerName ?? "—" },
        { labelKey: "financeDeliveryNotes.deliveryDate", value: formatDate(fmt, row.delivery_date) },
        { labelKey: "financeDeliveryNotes.issueDate", value: formatDate(fmt, row.issue_date) },
        {
          labelKey: "financeDeliveryNotes.shippingAddress",
          value: row.shipping_address?.trim() || "—",
        },
      ],
    };
    return {
      id: row.id,
      documentNumber: row.delivery_note_number,
      displayName,
      status: row.status,
      detailHref,
      delivery_date: row.delivery_date,
      issue_date: row.issue_date,
      shipping_address: row.shipping_address,
    };
  });
  return { rows: list, viewById };
}

export type ProformaInvoiceListRow = FinanceHubDocumentBrowseRow & {
  issue_date: string | null;
  valid_until: string | null;
  total_amount_minor: number;
  currency_code: string;
};

type ProformaDbRow = {
  id: string;
  proforma_number: string;
  status: string;
  customer_name: string | null;
  total_amount_minor: number;
  currency_code: string;
  issue_date: string | null;
  valid_until: string | null;
};

export function buildProformaInvoiceList(
  rows: ProformaDbRow[],
  fmt: RegionalFormatters,
): { rows: ProformaInvoiceListRow[]; viewById: Record<string, FinanceHubDocumentViewData> } {
  const viewById: Record<string, FinanceHubDocumentViewData> = {};
  const list: ProformaInvoiceListRow[] = rows.map((row) => {
    const displayName = row.customer_name?.trim() || row.proforma_number;
    const detailHref = `${Routes.finance.proformaInvoices}/${row.id}`;
    viewById[row.id] = {
      id: row.id,
      documentNumber: row.proforma_number,
      displayName,
      status: row.status,
      detailHref,
      titleKey: "financeProformaInvoice.title",
      statusLabelPrefix: "financeProformaInvoice.status.",
      fields: [
        { labelKey: "financeProformaInvoice.proformaNumber", value: row.proforma_number },
        { labelKey: "financeProformaInvoice.customer", value: row.customer_name ?? "—" },
        { labelKey: "financeProformaInvoice.issueDate", value: formatDate(fmt, row.issue_date) },
        { labelKey: "financeProformaInvoice.validUntil", value: formatDate(fmt, row.valid_until) },
        {
          labelKey: "finance.gross",
          value: formatCurrency(fmt, row.total_amount_minor, row.currency_code),
        },
      ],
    };
    return {
      id: row.id,
      documentNumber: row.proforma_number,
      displayName,
      status: row.status,
      detailHref,
      issue_date: row.issue_date,
      valid_until: row.valid_until,
      total_amount_minor: row.total_amount_minor,
      currency_code: row.currency_code,
    };
  });
  return { rows: list, viewById };
}

export type ReceiptListRow = FinanceHubDocumentBrowseRow & {
  amount_minor: number;
  currency_code: string;
  payment_method: string;
  issue_date: string | null;
};

type ReceiptDbRow = {
  id: string;
  receipt_number: string;
  status: string;
  payer_name: string | null;
  amount_minor: number;
  currency_code: string;
  payment_method: string;
  issue_date: string | null;
};

export function buildReceiptList(
  rows: ReceiptDbRow[],
  fmt: RegionalFormatters,
  paymentMethodLabels: Record<string, string>,
): { rows: ReceiptListRow[]; viewById: Record<string, FinanceHubDocumentViewData> } {
  const viewById: Record<string, FinanceHubDocumentViewData> = {};
  const list: ReceiptListRow[] = rows.map((row) => {
    const displayName = row.payer_name?.trim() || row.receipt_number;
    const detailHref = `${Routes.finance.receipts}/${row.id}`;
    const paymentLabel = paymentMethodLabels[row.payment_method] ?? row.payment_method;
    viewById[row.id] = {
      id: row.id,
      documentNumber: row.receipt_number,
      displayName,
      status: row.status,
      detailHref,
      titleKey: "financeReceipt.title",
      statusLabelPrefix: "financeReceipt.status.",
      fields: [
        { labelKey: "financeReceipt.receiptNumber", value: row.receipt_number },
        { labelKey: "financeReceipt.payer", value: row.payer_name ?? "—" },
        {
          labelKey: "financeReceipt.amount",
          value: formatCurrency(fmt, row.amount_minor, row.currency_code),
        },
        { labelKey: "financeReceipt.paymentMethodLabel", value: paymentLabel },
        { labelKey: "financeReceipt.issueDate", value: formatDate(fmt, row.issue_date) },
      ],
    };
    return {
      id: row.id,
      documentNumber: row.receipt_number,
      displayName,
      status: row.status,
      detailHref,
      amount_minor: row.amount_minor,
      currency_code: row.currency_code,
      payment_method: row.payment_method,
      issue_date: row.issue_date,
    };
  });
  return { rows: list, viewById };
}

export type ExpenseReceiptListRow = FinanceHubDocumentBrowseRow & {
  title: string | null;
  category: string;
  amount_minor: number;
  currency_code: string;
  vendor_name: string | null;
  expense_date: string | null;
};

type ExpenseDbRow = {
  id: string;
  expense_number: string;
  title: string | null;
  status: string;
  vendor_name: string | null;
  amount_minor: number;
  currency_code: string;
  expense_date: string | null;
  category: string;
};

export function buildExpenseReceiptList(
  rows: ExpenseDbRow[],
  fmt: RegionalFormatters,
  categoryLabels: Record<string, string>,
): { rows: ExpenseReceiptListRow[]; viewById: Record<string, FinanceHubDocumentViewData> } {
  const viewById: Record<string, FinanceHubDocumentViewData> = {};
  const list: ExpenseReceiptListRow[] = rows.map((row) => {
    const displayName = row.title?.trim() || row.vendor_name?.trim() || row.expense_number;
    const detailHref = `${Routes.finance.expenseReceipts}/${row.id}`;
    const categoryLabel = categoryLabels[row.category] ?? row.category;
    viewById[row.id] = {
      id: row.id,
      documentNumber: row.expense_number,
      displayName,
      status: row.status,
      detailHref,
      titleKey: "financeExpenseReceipt.title",
      statusLabelPrefix: "financeExpenseReceipt.status.",
      fields: [
        { labelKey: "financeExpenseReceipt.expenseNumber", value: row.expense_number },
        { labelKey: "financeExpenseReceipt.titleLabel", value: row.title ?? "—" },
        { labelKey: "financeExpenseReceipt.categoryLabel", value: categoryLabel },
        {
          labelKey: "financeExpenseReceipt.amount",
          value: formatCurrency(fmt, row.amount_minor, row.currency_code),
        },
        { labelKey: "financeExpenseReceipt.vendorName", value: row.vendor_name ?? "—" },
        { labelKey: "financeExpenseReceipt.expenseDate", value: formatDate(fmt, row.expense_date) },
      ],
    };
    return {
      id: row.id,
      documentNumber: row.expense_number,
      displayName,
      status: row.status,
      detailHref,
      title: row.title,
      category: row.category,
      amount_minor: row.amount_minor,
      currency_code: row.currency_code,
      vendor_name: row.vendor_name,
      expense_date: row.expense_date,
    };
  });
  return { rows: list, viewById };
}

export type PaymentConfirmationListRow = FinanceHubDocumentBrowseRow & {
  amount_minor: number;
  currency_code: string;
  payment_method: string;
  payment_date: string | null;
};

type PaymentConfirmationDbRow = {
  id: string;
  confirmation_number: string;
  status: string;
  payer_name: string | null;
  amount_minor: number;
  currency_code: string;
  payment_method: string;
  payment_date: string | null;
};

export function buildPaymentConfirmationList(
  rows: PaymentConfirmationDbRow[],
  fmt: RegionalFormatters,
  paymentMethodLabels: Record<string, string>,
): { rows: PaymentConfirmationListRow[]; viewById: Record<string, FinanceHubDocumentViewData> } {
  const viewById: Record<string, FinanceHubDocumentViewData> = {};
  const list: PaymentConfirmationListRow[] = rows.map((row) => {
    const displayName = row.payer_name?.trim() || row.confirmation_number;
    const detailHref = `${Routes.finance.paymentConfirmations}/${row.id}`;
    const paymentLabel = paymentMethodLabels[row.payment_method] ?? row.payment_method;
    viewById[row.id] = {
      id: row.id,
      documentNumber: row.confirmation_number,
      displayName,
      status: row.status,
      detailHref,
      titleKey: "financePaymentConfirmation.title",
      statusLabelPrefix: "financePaymentConfirmation.status.",
      fields: [
        { labelKey: "financePaymentConfirmation.confirmationNumber", value: row.confirmation_number },
        { labelKey: "financePaymentConfirmation.payerName", value: row.payer_name ?? "—" },
        {
          labelKey: "financePaymentConfirmation.amount",
          value: formatCurrency(fmt, row.amount_minor, row.currency_code),
        },
        { labelKey: "financePaymentConfirmation.paymentMethodLabel", value: paymentLabel },
        { labelKey: "financePaymentConfirmation.paymentDate", value: formatDate(fmt, row.payment_date) },
      ],
    };
    return {
      id: row.id,
      documentNumber: row.confirmation_number,
      displayName,
      status: row.status,
      detailHref,
      amount_minor: row.amount_minor,
      currency_code: row.currency_code,
      payment_method: row.payment_method,
      payment_date: row.payment_date,
    };
  });
  return { rows: list, viewById };
}
