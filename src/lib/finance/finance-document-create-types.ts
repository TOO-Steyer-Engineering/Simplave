export type FinanceDocumentCreateResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export type FinanceCreateCustomerOption = {
  id: string;
  name: string;
  customer_number?: string | null;
};

export type FinanceCreateOfferOption = {
  id: string;
  offer_number: string;
  customer_id: string | null;
  subject: string | null;
};

export type FinanceCreateOrderOption = {
  id: string;
  order_number: string;
  customer_id: string | null;
  subject: string | null;
};

export type FinanceCreateInvoiceOption = {
  id: string;
  invoice_number: string;
  customer_id: string | null;
  subject: string | null;
};

export type FinanceDocumentCreateFormOptions = {
  customers: FinanceCreateCustomerOption[];
  offers?: FinanceCreateOfferOption[];
  orders?: FinanceCreateOrderOption[];
  invoices?: FinanceCreateInvoiceOption[];
};

/** Vorausfüllung für Erstellungsdialoge aus CRM-Kontextmenüs. */
export type FinanceDocumentCreateDefaults = {
  customerId?: string;
  offerId?: string;
  orderId?: string;
  invoiceId?: string;
  notesInternal?: string;
};
