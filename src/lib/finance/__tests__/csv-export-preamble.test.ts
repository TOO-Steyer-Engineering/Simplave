import { describe, expect, it } from "vitest";
import {
  formatFinanceCsvPreamble,
  summarizeOpenItemsFiltersForExport,
} from "@/lib/finance/csv-export-preamble";

describe("formatFinanceCsvPreamble", () => {
  it("includes contract, scope, currency, and default boundaries", () => {
    const fixed = new Date("2026-01-15T10:00:00.000Z");
    const s = formatFinanceCsvPreamble(
      {
        title: "Test export",
        contractId: "test_v1",
        scopeLine: "scope detail",
        currencyLine: "currency detail",
        filterSummary: "aging=1_30",
      },
      fixed
    );
    expect(s).toContain("# Test export");
    expect(s).toContain("# contract: test_v1");
    expect(s).toContain("# generated_at: 2026-01-15T10:00:00.000Z");
    expect(s).toContain("# scope: scope detail");
    expect(s).toContain("# currency: currency detail");
    expect(s).toContain("# filters: aging=1_30");
    expect(s).toContain("not a management consolidated total");
    expect(s).toContain("Do not sum monetary columns across different currency_code");
  });

  it("omits filters line when filterSummary is empty", () => {
    const s = formatFinanceCsvPreamble({
      title: "T",
      contractId: "c",
      scopeLine: "s",
      currencyLine: "cur",
      filterSummary: "",
    });
    expect(s).not.toContain("# filters:");
  });
});

describe("summarizeOpenItemsFiltersForExport", () => {
  it("returns none when no filters", () => {
    expect(summarizeOpenItemsFiltersForExport({})).toBe("none");
  });

  it("serializes key filters", () => {
    expect(
      summarizeOpenItemsFiltersForExport({
        overdueOnly: true,
        agingBucket: "31_60",
        evaluationDate: "2026-03-01",
        limit: 100,
      })
    ).toBe("overdue=1; aging=31_60; asOf=2026-03-01; limit=100");
  });
});
