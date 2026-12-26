import { describe, expect, it } from "vitest";
import { mapFinanceInvoiceToEInvoice } from "../map-finance-invoice";
import type { FinanceEInvoiceSource } from "../map-finance-invoice";
import { generateEInvoiceXml } from "../generate-xml";
import type { CompanySnapshot } from "@/lib/company/snapshot";

const snapshot = {
  version: 1,
  identity: {
    companyName: "Example Company GmbH",
    displayName: "Example Company",
    email: "billing@mustermann.example",
    phone: null,
    website: null,
    defaultLocale: "de",
  },
  hq: {
    countryCode: "DE",
    postalCode: "10115",
    city: "Berlin",
    street: "Musterstr.",
    houseNo: "1",
    locationCode: null,
  },
  legalEntity: {
    id: "le-1",
    name: "Example Company GmbH",
    legalFormCode: "GmbH",
    legalFormOther: null,
    commercialRegister: "HRB 12345",
    vatId: "DE123456789",
    taxNumber: null,
    eori: null,
    businessId: null,
    otherTaxId: null,
  },
  taxes: {
    vatId: "DE123456789",
    taxNumber: null,
    commercialRegister: "HRB 12345",
    eori: null,
    businessId: null,
    otherTaxId: null,
  },
  bank: {
    id: null,
    accountHolder: "Example Company GmbH",
    iban: "DE89370400440532013000",
    bic: "COBADEFFXXX",
    bankName: "Commerzbank",
    currencyCode: "EUR",
  },
  branding: {
    logoUrl: null,
    primaryColor: "#000000",
    secondaryColor: null,
    accentColor: null,
    useLetterheadPdf: false,
    documentHeader: null,
    documentFooter: null,
  },
  renderMeta: {
    consumer: "invoice_pdf",
    mode: "live",
    createdAt: "2026-03-08T12:00:00.000Z",
    legalEntityIdBasis: "le-1",
  },
} as CompanySnapshot;

const source: FinanceEInvoiceSource = {
  invoice_number: "RE-2026-0001",
  issue_date: "2026-09-06",
  due_date: "2026-10-06",
  currency_code: "EUR",
  subject: "Dachsanierung",
  buyer_reference: "04011000-12345-34",
  subtotal_cents: 10_000,
  tax_cents: 1_900,
  total_cents: 11_900,
  snapshot,
  customer: {
    name: "Stadt Musterstadt",
    legal_name: "Stadt Musterstadt",
    email: "einkauf@musterstadt.example",
    address_line1: "Rathausplatz 1",
    postal_code: "20095",
    city: "Hamburg",
    country_code: "DE",
    vat_id: "DE987654321",
    buyer_reference: null,
    electronic_address: null,
    electronic_address_scheme: null,
    customer_number: "K-100",
  },
  items: [
    {
      position: 1,
      title: "Planung",
      description: "Planungsleistung",
      quantity: 1,
      unit_price: 100,
      unit_price_cents: 10_000,
      tax_rate_bps: 1900,
      unit_code: "C62",
      tax_category_code: "S",
    },
  ],
};

describe("generateEInvoiceXml", () => {
  it("renders XRechnung UBL XML containing the invoice number", async () => {
    const xml = await generateEInvoiceXml(mapFinanceInvoiceToEInvoice(source), {
      format: "XRECHNUNG-UBL",
      lang: "de-de",
    });
    const text = xml.toString("utf8");
    expect(text).toMatch(/Invoice/i);
    expect(text).toContain("RE-2026-0001");
    expect(text).toContain("04011000-12345-34");
  });
});
