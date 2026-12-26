import { describe, expect, it } from "vitest";
import type { CompanySnapshot } from "@/lib/company/snapshot";
import { rowsToFinanceEInvoiceSource } from "../load-source";

const snapshot = {
  version: 1,
  identity: {
    companyName: "Acme",
    displayName: "Acme",
    email: "a@example.com",
    phone: null,
    website: null,
    defaultLocale: "de",
  },
  hq: {
    countryCode: "DE",
    postalCode: "10115",
    city: "Berlin",
    street: "A",
    houseNo: "1",
    locationCode: null,
  },
  legalEntity: {
    id: "le",
    name: "Acme GmbH",
    legalFormCode: "GmbH",
    legalFormOther: null,
    commercialRegister: null,
    vatId: "DE1",
    taxNumber: null,
    eori: null,
    businessId: null,
    otherTaxId: null,
  },
  taxes: {
    vatId: "DE1",
    taxNumber: null,
    commercialRegister: null,
    eori: null,
    businessId: null,
    otherTaxId: null,
  },
  bank: {
    id: null,
    accountHolder: "Acme",
    iban: "DE89",
    bic: null,
    bankName: null,
    currencyCode: "EUR",
  },
  branding: {
    logoUrl: null,
    primaryColor: null,
    secondaryColor: null,
    accentColor: null,
    useLetterheadPdf: false,
    documentHeader: null,
    documentFooter: null,
  },
  renderMeta: {
    consumer: "invoice_pdf",
    mode: "live",
    createdAt: "2026-01-01T00:00:00.000Z",
    legalEntityIdBasis: "le",
  },
} as CompanySnapshot;

describe("rowsToFinanceEInvoiceSource", () => {
  it("uses created_at when issue_date is missing and copies EN16931 item codes", () => {
    const source = rowsToFinanceEInvoiceSource({
      invoice: {
        id: "i1",
        tenant_id: "t1",
        customer_id: "c1",
        invoice_number: "RE-9",
        issue_date: null,
        due_date: null,
        created_at: "2026-04-02T15:00:00.000Z",
        currency_code: "EUR",
        subject: null,
        buyer_reference: null,
        subtotal_cents: 100,
        tax_cents: 0,
        total_cents: 100,
        legal_entity_id: null,
        location_id: null,
        bank_account_id: null,
        company_snapshot: snapshot,
      },
      items: [
        {
          position: 1,
          title: "Std",
          description: null,
          quantity: "2",
          unit_price: "50",
          unit_price_cents: 5000,
          tax_rate_bps: 0,
          unit_code: "HUR",
          tax_category_code: "Z",
        },
      ],
      customer: {
        name: "Buyer",
        legal_name: null,
        email: null,
        address_line1: null,
        postal_code: null,
        city: null,
        country_code: "DE",
        vat_id: "DE9",
        buyer_reference: "leitweg",
        electronic_address: null,
        electronic_address_scheme: null,
        customer_number: "K1",
      },
      snapshot,
    });

    expect(source.issue_date).toBe("2026-04-02");
    expect(source.customer.vat_id).toBe("DE9");
    expect(source.customer.buyer_reference).toBe("leitweg");
    expect(source.items[0]).toMatchObject({
      description: "Std",
      quantity: 2,
      unit_code: "HUR",
      tax_category_code: "Z",
    });
  });
});
