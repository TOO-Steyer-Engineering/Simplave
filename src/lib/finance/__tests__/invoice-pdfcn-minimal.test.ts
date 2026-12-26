import { describe, expect, it } from "vitest";
import { mapFinanceInvoiceToPdfcnMinimal } from "@/lib/finance/invoice-pdfcn-minimal";
import { renderInvoicePdfcnMinimal } from "@/lib/finance/render-invoice-pdfcn";
import type { EffectiveRegionalSettings } from "@/lib/regional/types";

const regional: EffectiveRegionalSettings = {
  intlLocale: "de-DE",
  defaultCurrencyCode: "EUR",
  dateStyle: "medium",
  timeStyle: "short",
  timezone: "Europe/Berlin",
};

describe("mapFinanceInvoiceToPdfcnMinimal", () => {
  it("maps company, customer, lines and regional currency without dollar literals", () => {
    const data = mapFinanceInvoiceToPdfcnMinimal({
      regional,
      currencyCode: "CHF",
      invoiceNumber: "RE-2026-0042",
      issueDate: "2026-03-15",
      dueDate: "2026-04-14",
      subject: "Hydraulikpresse",
      identity: {
        companyName: "Example Company GmbH",
        displayName: "Example Company",
        email: "office@example.com",
        phone: "+49 123",
        website: null,
        defaultLocale: "de",
      },
      hq: {
        street: "Werkstr.",
        houseNo: "1",
        postalCode: "12345",
        city: "Berlin",
        countryCode: "DE",
        locationCode: null,
      },
      customer: {
        name: "Kunde AG",
        email: "ap@kunde.example",
        phone: null,
        address_line1: "Industrieweg 9",
        postal_code: "8000",
        city: "Zürich",
        country_code: "CH",
        vat_id: "CHE-123.456.789",
      },
      items: [
        {
          title: "Presse",
          description: "Hydraulikpresse Typ A",
          quantity: 2,
          unit_price_cents: 12_500,
        },
      ],
      subtotalCents: 25_000,
      taxCents: 1_900,
      totalCents: 26_900,
    });

    expect(data.invoiceNumber).toBe("RE-2026-0042");
    expect(data.companyName).toBe("Example Company");
    expect(data.companyEmail).toBe("office@example.com");
    expect(data.companyAddress).toContain("Berlin");
    expect(data.billTo.name).toBe("Kunde AG");
    expect(data.billTo.address).toContain("Zürich");
    expect(data.notes).toBe("Subject: Hydraulikpresse");
    expect(data.paymentTerms.gst).toBe("CHE-123.456.789");
    expect(data.items).toHaveLength(1);
    expect(data.items[0]?.description).toBe("Hydraulikpresse Typ A");
    expect(data.items[0]?.quantity).toBe(2);
    expect(data.items[0]?.unitPriceLabel).toMatch(/CHF/);
    expect(data.summary.totalLabel).toMatch(/CHF/);
    expect(JSON.stringify(data)).not.toMatch(/\$/);
  });

  it("falls back to a single total line when there are no items", () => {
    const data = mapFinanceInvoiceToPdfcnMinimal({
      regional,
      currencyCode: "EUR",
      invoiceNumber: null,
      issueDate: null,
      dueDate: null,
      subject: null,
      identity: {
        companyName: "Firma",
        displayName: null,
        email: null,
        phone: null,
        website: null,
        defaultLocale: null,
      },
      hq: {
        street: null,
        houseNo: null,
        postalCode: null,
        city: null,
        countryCode: null,
        locationCode: null,
      },
      customer: null,
      items: [],
      subtotalCents: 0,
      taxCents: 0,
      totalCents: 10_000,
    });

    expect(data.invoiceNumber).toBe("(unassigned)");
    expect(data.items).toHaveLength(1);
    expect(data.items[0]?.description).toBe("Total");
    expect(data.summary.totalLabel).toMatch(/€|EUR/);
    expect(data.notes).toBeUndefined();
  });
});

describe("renderInvoicePdfcnMinimal", () => {
  it("returns PDF bytes for a mapped invoice", async () => {
    const data = mapFinanceInvoiceToPdfcnMinimal({
      regional,
      currencyCode: "EUR",
      invoiceNumber: "RE-1",
      issueDate: "2026-03-15",
      dueDate: "2026-04-14",
      subject: "Test",
      identity: {
        companyName: "Firma",
        displayName: "Firma",
        email: "a@b.c",
        phone: null,
        website: null,
        defaultLocale: "de",
      },
      hq: {
        street: "A",
        houseNo: "1",
        postalCode: "12345",
        city: "Berlin",
        countryCode: "DE",
        locationCode: null,
      },
      customer: { name: "Kunde" },
      items: [{ title: "Pos", quantity: 1, unit_price_cents: 1000 }],
      subtotalCents: 1000,
      taxCents: 190,
      totalCents: 1190,
    });
    const bytes = await renderInvoicePdfcnMinimal(data);
    expect(Buffer.from(bytes.subarray(0, 4)).toString("ascii")).toBe("%PDF");
  }, 30_000);
});
