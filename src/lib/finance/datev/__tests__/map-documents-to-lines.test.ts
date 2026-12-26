import { describe, expect, it } from "vitest";
import { skr03Preset, skr04Preset } from "@/lib/finance/datev/presets";
import { mapDocumentsToDatevLines } from "@/lib/finance/datev/map-documents-to-lines";
import { personAccount } from "@/lib/finance/datev/person-account";
import { validateDatevMapping } from "@/lib/finance/datev/validate-mapping";
import { excludeAlreadyExported } from "@/lib/finance/datev/exclude-exported";
import { buildDatevControlReport } from "@/lib/finance/datev/control-report";
import type { DatevMapping } from "@/lib/finance/datev/types";

const mapping: DatevMapping = skr03Preset();

describe("personAccount", () => {
  it("adds the numeric part of a party number to the base", () => {
    expect(personAccount("K-0042", 10000)).toBe("10042");
    expect(personAccount("70015", 70000)).toBe("70015");
  });

  it("returns null when the party number has no digits", () => {
    expect(personAccount("ACME", 10000)).toBeNull();
  });
});

describe("validateDatevMapping", () => {
  it("accepts a complete SKR03 preset", () => {
    expect(validateDatevMapping(mapping)).toEqual([]);
  });

  it("reports missing revenue and tax-key maps", () => {
    const broken: DatevMapping = {
      ...mapping,
      accounts: { ...mapping.accounts, revenueByTaxBps: {}, bank: "" },
      taxKeys: { salesByTaxBps: {}, purchaseByTaxBps: {} },
    };
    const codes = validateDatevMapping(broken).map((e) => e.code);
    expect(codes).toContain("MISSING_BANK");
    expect(codes).toContain("MISSING_REVENUE_MAP");
    expect(codes).toContain("MISSING_SALES_TAX_KEY_MAP");
  });
});

describe("mapDocumentsToDatevLines", () => {
  it("maps a 19% sales invoice as debit debtor / credit revenue with BU 3", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      invoices: [
        {
          id: "inv-1",
          status: "sent",
          invoiceNumber: "RE-2026-001",
          issueDate: "2026-09-15",
          customerNumber: "K-0042",
          customerName: "ACME",
          buckets: [{ taxRateBps: 1900, netMinor: 100_000, taxMinor: 19000 }],
        },
      ],
    });
    expect(result.errors).toEqual([]);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({
      // Umsatz ist brutto: DATEV rechnet die Steuer über BU 3 aus dem Brutto heraus.
      amount: 1190,
      debitCredit: "S",
      account: "10042",
      contraAccount: "8400",
      taxKey: "3",
      documentField1: "RE-2026-001",
    });
  });

  it("emits one line per tax rate on mixed invoices", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      invoices: [
        {
          id: "inv-mix",
          status: "paid",
          invoiceNumber: "RE-MIX",
          issueDate: "2026-09-16",
          customerNumber: "10",
          customerName: "Mix GmbH",
          buckets: [
            { taxRateBps: 1900, netMinor: 100_000, taxMinor: 19000 },
            { taxRateBps: 700, netMinor: 50_000, taxMinor: 3500 },
          ],
        },
      ],
    });
    expect(result.lines.map((l) => [l.contraAccount, l.taxKey, l.amount])).toEqual([
      ["8400", "3", 1190],
      ["8300", "2", 535],
    ]);
  });

  it("skips draft and void invoices", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      invoices: [
        {
          id: "d",
          status: "draft",
          invoiceNumber: "D",
          issueDate: "2026-09-01",
          customerNumber: "1",
          customerName: "X",
          buckets: [{ taxRateBps: 1900, netMinor: 100, taxMinor: 19 }],
        },
        {
          id: "v",
          status: "void",
          invoiceNumber: "V",
          issueDate: "2026-09-01",
          customerNumber: "1",
          customerName: "X",
          buckets: [{ taxRateBps: 1900, netMinor: 100, taxMinor: 19 }],
        },
      ],
    });
    expect(result.lines).toEqual([]);
  });

  it("maps a credit note as Haben on the debtor", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      creditNotes: [
        {
          id: "cn-1",
          status: "finalized",
          creditNoteNumber: "GS-1",
          issueDate: "2026-09-20",
          customerNumber: "5",
          customerName: "ACME",
          netMinor: 11900,
          taxMinor: 2261,
        },
      ],
    });
    expect(result.lines[0]).toMatchObject({
      debitCredit: "H",
      account: "10005",
      contraAccount: "8400",
      taxKey: "3",
      documentField1: "GS-1",
      amount: 141.61,
    });
  });

  it("maps an AP bill as expense debit / creditor with purchase tax key", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      payables: [
        {
          id: "ap-1",
          status: "open",
          vendorInvoiceNumber: "ER-99",
          issueDate: "2026-09-10",
          vendorNumber: "12",
          vendorName: "Büro GmbH",
          netMinor: 20000,
          taxMinor: 3800,
        },
      ],
    });
    expect(result.lines[0]).toMatchObject({
      debitCredit: "S",
      account: mapping.accounts.expenseDefault,
      contraAccount: "70012",
      taxKey: "9",
      documentField1: "ER-99",
      amount: 238,
    });
  });

  it("maps a customer payment as bank debit / debtor credit without tax key", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      customerPayments: [
        {
          id: "pay-1",
          status: "succeeded",
          paidAt: "2026-09-18T12:00:00.000Z",
          amountMajor: 1190,
          customerNumber: "42",
          invoiceNumber: "RE-2026-001",
          reference: "Überweisung",
        },
      ],
    });
    expect(result.lines[0]).toMatchObject({
      debitCredit: "S",
      account: "1200",
      contraAccount: "10042",
      taxKey: "",
      amount: 1190,
      documentField1: "RE-2026-001",
    });
  });

  it("maps an executed vendor payment as creditor debit / bank credit", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      vendorPayments: [
        {
          id: "vp-1",
          executionStatus: "executed",
          executedAt: "2026-09-22T08:00:00.000Z",
          amountMajor: 238,
          vendorNumber: "12",
          vendorInvoiceNumber: "ER-99",
        },
      ],
    });
    expect(result.lines[0]).toMatchObject({
      debitCredit: "S",
      account: "70012",
      contraAccount: "1200",
      taxKey: "",
      amount: 238,
    });
  });

  it("records ERROR and no line when mapping or person account is missing", () => {
    const result = mapDocumentsToDatevLines({
      mapping,
      invoices: [
        {
          id: "inv-x",
          status: "sent",
          invoiceNumber: "RE-X",
          issueDate: "2026-09-15",
          customerNumber: "ACME",
          customerName: "ACME",
          buckets: [{ taxRateBps: 1900, netMinor: 1000, taxMinor: 190 }],
        },
        {
          id: "inv-y",
          status: "sent",
          invoiceNumber: "RE-Y",
          issueDate: "2026-09-15",
          customerNumber: "1",
          customerName: "Y",
          buckets: [{ taxRateBps: 1234, netMinor: 1000, taxMinor: 123 }],
        },
      ],
    });
    expect(result.lines).toEqual([]);
    expect(result.errors.map((e) => e.code).sort()).toEqual([
      "MISSING_PERSON_ACCOUNT",
      "MISSING_TAX_MAPPING",
    ]);
  });

  it("uses SKR04 revenue accounts from the SKR04 preset", () => {
    const result = mapDocumentsToDatevLines({
      mapping: skr04Preset(),
      invoices: [
        {
          id: "inv-4",
          status: "overdue",
          invoiceNumber: "RE-4",
          issueDate: "2026-09-15",
          customerNumber: "8",
          customerName: "Z",
          buckets: [{ taxRateBps: 1900, netMinor: 10000, taxMinor: 1900 }],
        },
      ],
    });
    expect(result.lines[0]?.contraAccount).toBe("4400");
    expect(result.lines[0]?.account).toBe("10008");
  });
});

describe("excludeAlreadyExported", () => {
  it("drops documents that were already exported unless includeExported is set", () => {
    const exported = new Set(["sales_invoice:inv-1"]);
    const docs = {
      invoices: [{ id: "inv-1" }, { id: "inv-2" }],
      creditNotes: [{ id: "cn-1" }],
    };
    expect(excludeAlreadyExported(docs, exported, false).invoices.map((d) => d.id)).toEqual(["inv-2"]);
    expect(excludeAlreadyExported(docs, exported, true).invoices.map((d) => d.id)).toEqual([
      "inv-1",
      "inv-2",
    ]);
  });
});

describe("buildDatevControlReport", () => {
  it("summarizes line counts, debit/credit totals, and errors", () => {
    const report = buildDatevControlReport({
      period: "2026-09",
      skr: "SKR03",
      lines: [
        {
          amount: 1000,
          debitCredit: "S",
          currency: "EUR",
          account: "10042",
          contraAccount: "8400",
          taxKey: "3",
          documentDate: "2026-09-15",
          documentField1: "RE-1",
          postingText: "x",
        },
        {
          amount: 119,
          debitCredit: "H",
          currency: "EUR",
          account: "10005",
          contraAccount: "8400",
          taxKey: "3",
          documentDate: "2026-09-20",
          documentField1: "GS-1",
          postingText: "y",
        },
      ],
      errors: [{ severity: "ERROR", code: "MISSING_TAX_MAPPING", documentKind: "sales_invoice", documentId: "a", message: "x" }],
    });
    expect(report).toContain("lines_total;2");
    expect(report).toContain("debit_EUR;1000.00");
    expect(report).toContain("credit_EUR;119.00");
    expect(report).toContain("errors;1");
    expect(report).toContain("error;MISSING_TAX_MAPPING;sales_invoice;a;x");
  });
});
