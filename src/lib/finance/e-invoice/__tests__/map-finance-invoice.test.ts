import { describe, expect, it } from "vitest";
import type { CompanySnapshot } from "@/lib/company/snapshot";
import { mapFinanceInvoiceToEInvoice } from "../map-finance-invoice";
import type { FinanceEInvoiceSource } from "../map-finance-invoice";

const snapshot: CompanySnapshot = {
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
};

function source(overrides: Partial<FinanceEInvoiceSource> = {}): FinanceEInvoiceSource {
  return {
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
      buyer_reference: "legacy-customer-ref",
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
        unit_code: null,
        tax_category_code: null,
      },
    ],
    ...overrides,
  };
}

describe("mapFinanceInvoiceToEInvoice", () => {
  it("maps header, parties, tax, totals and lines into the UBL-JSON shape", () => {
    const ubl = mapFinanceInvoiceToEInvoice(source())["ubl:Invoice"];

    expect(ubl["cbc:ID"]).toBe("RE-2026-0001");
    expect(ubl["cbc:IssueDate"]).toBe("2026-09-06");
    expect(ubl["cbc:DueDate"]).toBe("2026-10-06");
    expect(ubl["cbc:InvoiceTypeCode"]).toBe("380");
    expect(ubl["cbc:DocumentCurrencyCode"]).toBe("EUR");
    expect(ubl["cbc:BuyerReference"]).toBe("04011000-12345-34");

    const seller = ubl["cac:AccountingSupplierParty"]["cac:Party"];
    expect(seller["cac:PartyLegalEntity"]["cbc:RegistrationName"]).toBe("Example Company GmbH");
    expect(seller["cac:PostalAddress"]["cbc:CityName"]).toBe("Berlin");
    expect(seller["cac:PartyTaxScheme"][0]["cbc:CompanyID"]).toBe("DE123456789");
    expect(seller["cbc:EndpointID"]).toBe("billing@mustermann.example");
    expect(seller["cbc:EndpointID@schemeID"]).toBe("EM");

    const buyer = ubl["cac:AccountingCustomerParty"]["cac:Party"];
    expect(buyer["cac:PartyName"]["cbc:Name"]).toBe("Stadt Musterstadt");
    expect(buyer["cac:PostalAddress"]["cbc:PostalZone"]).toBe("20095");

    const means = ubl["cac:PaymentMeans"][0];
    expect(means["cbc:PaymentMeansCode"]).toBe("30");
    expect(means["cac:PayeeFinancialAccount"]["cbc:ID"]).toBe("DE89370400440532013000");

    const tax = ubl["cac:TaxTotal"][0];
    expect(tax["cbc:TaxAmount"]).toBe("19.00");
    expect(tax["cbc:TaxAmount@currencyID"]).toBe("EUR");
    expect(tax["cac:TaxSubtotal"][0]["cac:TaxCategory"]["cbc:ID"]).toBe("S");
    expect(tax["cac:TaxSubtotal"][0]["cac:TaxCategory"]["cbc:Percent"]).toBe("19.00");

    expect(ubl["cac:LegalMonetaryTotal"]["cbc:PayableAmount"]).toBe("119.00");

    const line = ubl["cac:InvoiceLine"][0];
    expect(line["cbc:InvoicedQuantity@unitCode"]).toBe("C62");
    expect(line["cac:Item"]["cbc:Name"]).toBe("Planung");
    expect(line["cac:Item"]["cac:ClassifiedTaxCategory"]["cbc:ID"]).toBe("S");
    expect(line["cbc:LineExtensionAmount"]).toBe("100.00");
  });

  it("falls back to customer or invoice number for BT-10 when Leitweg-ID is empty", () => {
    expect(
      mapFinanceInvoiceToEInvoice(source({ buyer_reference: null }))["ubl:Invoice"]["cbc:BuyerReference"],
    ).toBe("legacy-customer-ref");
    expect(
      mapFinanceInvoiceToEInvoice(
        source({
          buyer_reference: "  ",
          customer: { ...source().customer, buyer_reference: null },
        }),
      )["ubl:Invoice"]["cbc:BuyerReference"],
    ).toBe("K-100");
  });

  it("maps 0% lines to tax category Z unless overridden", () => {
    const ubl = mapFinanceInvoiceToEInvoice(
      source({
        subtotal_cents: 10_000,
        tax_cents: 0,
        total_cents: 10_000,
        items: [
          {
            position: 1,
            title: "Kleinbetrag",
            description: "ohne USt",
            quantity: 1,
            unit_price: 100,
            unit_price_cents: 10_000,
            tax_rate_bps: 0,
            unit_code: "HUR",
            tax_category_code: null,
          },
        ],
      }),
    )["ubl:Invoice"];
    expect(ubl["cac:InvoiceLine"][0]["cbc:InvoicedQuantity@unitCode"]).toBe("HUR");
    expect(ubl["cac:InvoiceLine"][0]["cac:Item"]["cac:ClassifiedTaxCategory"]["cbc:ID"]).toBe("Z");
    expect(ubl["cac:TaxTotal"][0]["cac:TaxSubtotal"][0]["cac:TaxCategory"]["cbc:ID"]).toBe("Z");
  });

  it("rejects invoices without number or line items", () => {
    expect(() => mapFinanceInvoiceToEInvoice(source({ invoice_number: "" }))).toThrow(/invoice_number/i);
    expect(() => mapFinanceInvoiceToEInvoice(source({ items: [] }))).toThrow(/items/i);
  });

  it("keeps beneficiary IBAN in payment means when snapshot bank has correspondent", () => {
    const kaspiIban = "KZ000000000000000000";
    const kaspiSnapshot: CompanySnapshot = {
      ...snapshot,
      bank: {
        ...snapshot.bank,
        accountLabel: "Kaspi",
        iban: kaspiIban,
        bic: "CASPKZKA",
        bankName: "Kaspi Bank JSC",
        currencyCode: "KZT",
        correspondent: {
          currencyCode: "EUR",
          bankName: "Raiffeisen Bank International AG",
          swift: "RZBAATWW",
          accountNumber: "000-00.000.000",
        },
      },
    };

    const means = mapFinanceInvoiceToEInvoice(source({ snapshot: kaspiSnapshot }))["ubl:Invoice"][
      "cac:PaymentMeans"
    ][0];
    expect(means["cac:PayeeFinancialAccount"]["cbc:ID"]).toBe(kaspiIban);
    expect(means["cac:PayeeFinancialAccount"]["cbc:ID"]).not.toBe("000-00.000.000");
  });
});
