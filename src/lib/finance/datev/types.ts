export type DatevDebitCredit = "S" | "H";

export type DatevExtfHeader = {
  createdAt: Date;
  advisorNo: string;
  clientNo: string;
  /** ISO date YYYY-MM-DD */
  fiscalYearStart: string;
  accountLength: 4 | 8;
  dateFrom: string;
  dateTo: string;
  label: string;
};

export type DatevBookingLine = {
  /**
   * Gross amount in major units (DATEV Umsatz without S/H). DATEV derives the tax from the
   * gross amount via the BU key or the automatic account, so the Umsatz is never net.
   */
  amount: number;
  debitCredit: DatevDebitCredit;
  currency: string;
  account: string;
  contraAccount: string;
  taxKey: string;
  /** ISO date YYYY-MM-DD */
  documentDate: string;
  documentField1: string;
  documentField2?: string;
  postingText: string;
};

export type DatevDocumentKind =
  | "sales_invoice"
  | "credit_note"
  | "accounts_payable"
  | "customer_payment"
  | "vendor_payment";

export const DATEV_DOCUMENT_KINDS: DatevDocumentKind[] = [
  "sales_invoice",
  "credit_note",
  "accounts_payable",
  "customer_payment",
  "vendor_payment",
];

export type DatevExportError = {
  severity: "ERROR" | "WARNING";
  code: string;
  documentKind: DatevDocumentKind;
  documentId: string;
  message: string;
};

export type DatevAccountMap = {
  bank: string;
  debtorBase: number;
  creditorBase: number;
  revenueByTaxBps: Record<number, string>;
  expenseDefault: string;
};

export type DatevBuMap = {
  salesByTaxBps: Record<number, string>;
  purchaseByTaxBps: Record<number, string>;
};

export type DatevMapping = {
  skr: "SKR03" | "SKR04";
  accounts: DatevAccountMap;
  taxKeys: DatevBuMap;
};

export type DatevTaxBucket = {
  taxRateBps: number;
  netMinor: number;
  taxMinor: number;
};
