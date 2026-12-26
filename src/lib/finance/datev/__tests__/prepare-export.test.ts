import { describe, expect, it } from "vitest";
import { prepareDatevExportFiles } from "@/lib/finance/datev/prepare-export";
import { skr03Preset } from "@/lib/finance/datev/presets";
import type { DatevBookingLine, DatevExtfHeader } from "@/lib/finance/datev/types";

const header: DatevExtfHeader = {
  createdAt: new Date("2026-09-07T10:00:00.000Z"),
  advisorNo: "10000",
  clientNo: "1",
  fiscalYearStart: "2026-01-01",
  accountLength: 4,
  dateFrom: "2026-09-01",
  dateTo: "2026-09-30",
  label: "September",
};

const line: DatevBookingLine = {
  amount: 1000,
  debitCredit: "S",
  currency: "EUR",
  account: "10042",
  contraAccount: "8400",
  taxKey: "3",
  documentDate: "2026-09-15",
  documentField1: "RE-1",
  postingText: "Rechnung ACME",
};

describe("prepareDatevExportFiles", () => {
  it("emits EXTF when mapping and documents are valid", () => {
    const result = prepareDatevExportFiles({
      mappingIssues: [],
      lines: [line],
      documentErrors: [],
      header,
      period: "2026-09-01..2026-09-30",
      skr: skr03Preset().skr,
    });
    expect(result.status).toBe("GENERATED");
    expect(result.extf).toContain("EXTF;700;21;Buchungsstapel");
    expect(result.control).toContain("lines_total;1");
  });

  it("stores a control report and no EXTF when mapping is incomplete", () => {
    const result = prepareDatevExportFiles({
      mappingIssues: [{ code: "MISSING_BANK", message: "Bank account is required." }],
      lines: [line],
      documentErrors: [],
      header,
      period: "2026-09-01..2026-09-30",
      skr: "SKR03",
    });
    expect(result.status).toBe("FAILED");
    expect(result.extf).toBeNull();
    expect(result.control).toContain("lines_total;0");
    expect(result.control).toContain("error;MISSING_BANK;");
  });

  it("stores a control report and no EXTF when a document mapping is missing", () => {
    const result = prepareDatevExportFiles({
      mappingIssues: [],
      lines: [line],
      documentErrors: [
        {
          severity: "ERROR",
          code: "MISSING_TAX_MAPPING",
          documentKind: "sales_invoice",
          documentId: "inv-y",
          message: "No DATEV map for 1234 bps.",
        },
      ],
      header,
      period: "2026-09-01..2026-09-30",
      skr: "SKR03",
    });
    expect(result.status).toBe("FAILED");
    expect(result.extf).toBeNull();
    expect(result.control).toContain("error;MISSING_TAX_MAPPING;sales_invoice;inv-y;");
  });
});
