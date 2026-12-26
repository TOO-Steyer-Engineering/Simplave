import { personAccount } from "./person-account";
import type {
  DatevBookingLine,
  DatevDocumentKind,
  DatevExportError,
  DatevMapping,
  DatevTaxBucket,
} from "./types";

export type DatevInvoiceInput = {
  id: string;
  status: string;
  invoiceNumber: string | null;
  issueDate: string;
  customerNumber: string | null;
  customerName: string;
  buckets: DatevTaxBucket[];
};

export type DatevCreditNoteInput = {
  id: string;
  status: string;
  creditNoteNumber: string | null;
  issueDate: string;
  customerNumber: string | null;
  customerName: string;
  netMinor: number;
  taxMinor: number;
};

export type DatevPayableInput = {
  id: string;
  status: string;
  vendorInvoiceNumber: string;
  issueDate: string;
  vendorNumber: string | null;
  vendorName: string;
  netMinor: number;
  taxMinor: number;
};

export type DatevCustomerPaymentInput = {
  id: string;
  status: string;
  paidAt: string | null;
  amountMajor: number;
  customerNumber: string | null;
  invoiceNumber: string | null;
  reference: string | null;
};

export type DatevVendorPaymentInput = {
  id: string;
  executionStatus: string;
  executedAt: string | null;
  amountMajor: number;
  vendorNumber: string | null;
  vendorInvoiceNumber: string | null;
};

const INVOICE_STATUSES = new Set(["sent", "partial", "paid", "overdue"]);
const CREDIT_STATUSES = new Set(["finalized"]);
const PAYABLE_STATUSES = new Set(["open", "partially_paid", "paid"]);

function minorToMajor(minor: number): number {
  return Math.round(minor) / 100;
}

function inferTaxBps(netMinor: number, taxMinor: number): number {
  if (netMinor <= 0 || taxMinor <= 0) return 0;
  return Math.round((taxMinor / netMinor) * 10_000);
}

function lookup(map: Record<number, string>, bps: number): string | undefined {
  if (Object.prototype.hasOwnProperty.call(map, bps)) return map[bps];
  return undefined;
}

function isoDate(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  return value.slice(0, 10);
}

export function mapDocumentsToDatevLines(input: {
  mapping: DatevMapping;
  invoices?: DatevInvoiceInput[];
  creditNotes?: DatevCreditNoteInput[];
  payables?: DatevPayableInput[];
  customerPayments?: DatevCustomerPaymentInput[];
  vendorPayments?: DatevVendorPaymentInput[];
}): { lines: DatevBookingLine[]; errors: DatevExportError[]; exportedKeys: string[] } {
  const lines: DatevBookingLine[] = [];
  const errors: DatevExportError[] = [];
  const exportedKeys: string[] = [];
  const { mapping } = input;

  const pushError = (
    kind: DatevDocumentKind,
    id: string,
    code: string,
    message: string,
  ) => {
    errors.push({ severity: "ERROR", code, documentKind: kind, documentId: id, message });
  };

  for (const inv of input.invoices ?? []) {
    if (!INVOICE_STATUSES.has(inv.status)) continue;
    const debtor = personAccount(inv.customerNumber, mapping.accounts.debtorBase);
    if (!debtor) {
      pushError("sales_invoice", inv.id, "MISSING_PERSON_ACCOUNT", "Customer number is not numeric.");
      continue;
    }
    let any = false;
    let failed = false;
    for (const bucket of inv.buckets) {
      const revenue = lookup(mapping.accounts.revenueByTaxBps, bucket.taxRateBps);
      const taxKey = lookup(mapping.taxKeys.salesByTaxBps, bucket.taxRateBps);
      if (revenue == null || taxKey == null) {
        pushError("sales_invoice", inv.id, "MISSING_TAX_MAPPING", `No DATEV map for ${bucket.taxRateBps} bps.`);
        failed = true;
        continue;
      }
      lines.push({
        amount: minorToMajor(bucket.netMinor + bucket.taxMinor),
        debitCredit: "S",
        currency: "EUR",
        account: debtor,
        contraAccount: revenue,
        taxKey,
        documentDate: inv.issueDate,
        documentField1: inv.invoiceNumber ?? inv.id,
        postingText: `Rechnung ${inv.customerName}`.trim(),
      });
      any = true;
    }
    if (any && !failed) exportedKeys.push(`sales_invoice:${inv.id}`);
  }

  for (const cn of input.creditNotes ?? []) {
    if (!CREDIT_STATUSES.has(cn.status)) continue;
    const debtor = personAccount(cn.customerNumber, mapping.accounts.debtorBase);
    if (!debtor) {
      pushError("credit_note", cn.id, "MISSING_PERSON_ACCOUNT", "Customer number is not numeric.");
      continue;
    }
    const bps = inferTaxBps(cn.netMinor, cn.taxMinor);
    const revenue = lookup(mapping.accounts.revenueByTaxBps, bps);
    const taxKey = lookup(mapping.taxKeys.salesByTaxBps, bps);
    if (revenue == null || taxKey == null) {
      pushError("credit_note", cn.id, "MISSING_TAX_MAPPING", `No DATEV map for ${bps} bps.`);
      continue;
    }
    lines.push({
      amount: minorToMajor(cn.netMinor + cn.taxMinor),
      debitCredit: "H",
      currency: "EUR",
      account: debtor,
      contraAccount: revenue,
      taxKey,
      documentDate: cn.issueDate,
      documentField1: cn.creditNoteNumber ?? cn.id,
      postingText: `Gutschrift ${cn.customerName}`.trim(),
    });
    exportedKeys.push(`credit_note:${cn.id}`);
  }

  for (const ap of input.payables ?? []) {
    if (!PAYABLE_STATUSES.has(ap.status)) continue;
    const creditor = personAccount(ap.vendorNumber, mapping.accounts.creditorBase);
    if (!creditor) {
      pushError("accounts_payable", ap.id, "MISSING_PERSON_ACCOUNT", "Vendor number is not numeric.");
      continue;
    }
    const bps = inferTaxBps(ap.netMinor, ap.taxMinor);
    const taxKey = lookup(mapping.taxKeys.purchaseByTaxBps, bps);
    if (taxKey == null) {
      pushError("accounts_payable", ap.id, "MISSING_TAX_MAPPING", `No DATEV map for ${bps} bps.`);
      continue;
    }
    lines.push({
      amount: minorToMajor(ap.netMinor + ap.taxMinor),
      debitCredit: "S",
      currency: "EUR",
      account: mapping.accounts.expenseDefault,
      contraAccount: creditor,
      taxKey,
      documentDate: ap.issueDate,
      documentField1: ap.vendorInvoiceNumber,
      postingText: `Eingangsrechnung ${ap.vendorName}`.trim(),
    });
    exportedKeys.push(`accounts_payable:${ap.id}`);
  }

  for (const pay of input.customerPayments ?? []) {
    if (pay.status !== "succeeded") continue;
    const debtor = personAccount(pay.customerNumber, mapping.accounts.debtorBase);
    if (!debtor) {
      pushError("customer_payment", pay.id, "MISSING_PERSON_ACCOUNT", "Customer number is not numeric.");
      continue;
    }
    lines.push({
      amount: pay.amountMajor,
      debitCredit: "S",
      currency: "EUR",
      account: mapping.accounts.bank,
      contraAccount: debtor,
      taxKey: "",
      documentDate: isoDate(pay.paidAt, "1970-01-01"),
      documentField1: pay.invoiceNumber ?? pay.reference ?? pay.id,
      postingText: pay.reference?.trim() || "Kundenzahlung",
    });
    exportedKeys.push(`customer_payment:${pay.id}`);
  }

  for (const pay of input.vendorPayments ?? []) {
    if (pay.executionStatus !== "executed") continue;
    const creditor = personAccount(pay.vendorNumber, mapping.accounts.creditorBase);
    if (!creditor) {
      pushError("vendor_payment", pay.id, "MISSING_PERSON_ACCOUNT", "Vendor number is not numeric.");
      continue;
    }
    lines.push({
      amount: pay.amountMajor,
      debitCredit: "S",
      currency: "EUR",
      account: creditor,
      contraAccount: mapping.accounts.bank,
      taxKey: "",
      documentDate: isoDate(pay.executedAt, "1970-01-01"),
      documentField1: pay.vendorInvoiceNumber ?? pay.id,
      postingText: "Kreditorenzahlung",
    });
    exportedKeys.push(`vendor_payment:${pay.id}`);
  }

  return { lines, errors, exportedKeys };
}
