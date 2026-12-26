import { describe, expect, it } from "vitest";
import { summarizeAccountsPayableFiltersForExport } from "../csv-export-preamble";

describe("summarizeAccountsPayableFiltersForExport", () => {
  it("mirrors canonical AP list query keys", () => {
    const s = summarizeAccountsPayableFiltersForExport({
      openLiabilityOnly: true,
      dueSlice: "overdue",
      agingBucket: "1_30",
      search: "ACME",
      status: "open",
      vendorId: "v1",
      legalEntityId: "le1",
      evaluationDate: "2026-03-01",
      limit: 5000,
    });
    expect(s).toContain("apOpen=1");
    expect(s).toContain("apDueSlice=overdue");
    expect(s).toContain("apAging=1_30");
    expect(s).toContain("vendorId=v1");
    expect(s).toContain("legalEntityId=le1");
    expect(s).toContain("asOf=2026-03-01");
    expect(s).toContain("status=open");
    expect(s).toContain("limit=5000");
  });
});
