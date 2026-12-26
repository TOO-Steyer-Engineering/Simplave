import { describe, expect, it, vi } from "vitest";
import { buildAttachmentStorageTarget } from "@/lib/documents/attachment-storage-actions";
import {
  DEFAULT_E_INVOICE_FORMAT,
  eInvoiceXmlFileName,
  persistGeneratedEInvoice,
} from "../generate-and-store";
import { mapFinanceInvoiceToEInvoice } from "../map-finance-invoice";
import type { FinanceEInvoiceSource } from "../map-finance-invoice";
import type { CompanySnapshot } from "@/lib/company/snapshot";

const snapshot = {
  version: 1,
  identity: {
    companyName: "Acme GmbH",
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
    accountHolder: "Acme GmbH",
    iban: "DE89370400440532013000",
    bic: "COBADEFFXXX",
    bankName: "Bank",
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

const source: FinanceEInvoiceSource = {
  invoice_number: "RE-1",
  issue_date: "2026-09-06",
  due_date: null,
  currency_code: "EUR",
  subject: null,
  buyer_reference: "BT10",
  subtotal_cents: 100,
  tax_cents: 19,
  total_cents: 119,
  snapshot,
  customer: {
    name: "Buyer",
    legal_name: "Buyer",
    email: "b@example.com",
    address_line1: "Str 1",
    postal_code: "20095",
    city: "Hamburg",
    country_code: "DE",
    vat_id: "DE2",
    buyer_reference: null,
    electronic_address: null,
    electronic_address_scheme: null,
    customer_number: "K1",
  },
  items: [
    {
      position: 1,
      title: "Pos",
      description: "Pos",
      quantity: 1,
      unit_price: 1,
      unit_price_cents: 100,
      tax_rate_bps: 1900,
      unit_code: "C62",
      tax_category_code: "S",
    },
  ],
};

describe("persistGeneratedEInvoice", () => {
  it("uses XRECHNUNG-UBL and stores XML in finance-documents", async () => {
    expect(DEFAULT_E_INVOICE_FORMAT).toBe("XRECHNUNG-UBL");
    expect(eInvoiceXmlFileName("RE-1")).toBe("RE-1-xrechnung.xml");

    const generate = vi.fn(async () => Buffer.from("<Invoice/>"));
    const upload = vi.fn(async () => undefined);
    const saveResult = vi.fn(async () => undefined);

    const result = await persistGeneratedEInvoice({
      tenantId: "tenant-1",
      invoiceId: "inv-1",
      source,
      generate,
      upload,
      saveResult,
    });

    expect(generate).toHaveBeenCalledOnce();
    const [ubl, options] = generate.mock.calls[0];
    expect(ubl).toEqual(mapFinanceInvoiceToEInvoice(source));
    expect(options).toEqual({ format: "XRECHNUNG-UBL", lang: "de-de" });

    expect(upload).toHaveBeenCalledOnce();
    const uploaded = upload.mock.calls[0][0];
    expect(uploaded.bucket).toBe("finance-documents");
    expect(uploaded.objectPath).toContain("tenant-1/e-invoice/inv-1/");
    expect(uploaded.objectPath).toContain("RE-1-xrechnung.xml");
    expect(uploaded.contentType).toBe("application/xml");
    expect(Buffer.isBuffer(uploaded.body)).toBe(true);

    expect(saveResult).toHaveBeenCalledWith({
      ok: true,
      format: "XRECHNUNG-UBL",
      storagePath: `${uploaded.bucket}/${uploaded.objectPath}`,
    });
    expect(result.ok).toBe(true);
  });

  it("records mapping/generate failures without throwing", async () => {
    const saveResult = vi.fn(async () => undefined);
    const result = await persistGeneratedEInvoice({
      tenantId: "t",
      invoiceId: "i",
      source: { ...source, items: [] },
      generate: vi.fn(),
      upload: vi.fn(),
      saveResult,
    });
    expect(result.ok).toBe(false);
    expect(saveResult).toHaveBeenCalledWith(
      expect.objectContaining({ ok: false, error: expect.stringMatching(/items/i) }),
    );
  });

  it("builds storage targets under e-invoice", () => {
    const target = buildAttachmentStorageTarget("t1", "e-invoice", "inv", "RE-1-xrechnung.xml");
    expect(target.bucket).toBe("finance-documents");
    expect(target.objectPath).toContain("t1/e-invoice/inv/");
  });
});
