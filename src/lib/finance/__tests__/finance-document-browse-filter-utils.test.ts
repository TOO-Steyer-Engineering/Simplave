import { describe, expect, it } from "vitest";
import {
  compareFinanceBrowseValues,
  dateInFinanceBrowseRange,
  matchesFinanceAmountRange,
  parseFinanceAmountFilterInput,
} from "../finance-document-browse-filter-utils";

describe("parseFinanceAmountFilterInput", () => {
  it("parst Hauptwährung in Minor", () => {
    expect(parseFinanceAmountFilterInput("10")).toBe(1000);
    expect(parseFinanceAmountFilterInput("10,50")).toBe(1050);
  });

  it("liefert null für leere Eingabe", () => {
    expect(parseFinanceAmountFilterInput("")).toBeNull();
    expect(parseFinanceAmountFilterInput("  ")).toBeNull();
  });
});

describe("matchesFinanceAmountRange", () => {
  it("filtert Min/Max in Minor", () => {
    expect(matchesFinanceAmountRange(1500, "10", "")).toBe(true);
    expect(matchesFinanceAmountRange(500, "10", "")).toBe(false);
    expect(matchesFinanceAmountRange(1500, "", "20")).toBe(true);
    expect(matchesFinanceAmountRange(2500, "", "20")).toBe(false);
  });
});

describe("compareFinanceBrowseValues", () => {
  it("sortiert Zahlen und Strings", () => {
    expect(compareFinanceBrowseValues(100, 200, "asc")).toBeLessThan(0);
    expect(compareFinanceBrowseValues(200, 100, "desc")).toBeLessThan(0);
    expect(compareFinanceBrowseValues("b", "a", "asc")).toBeGreaterThan(0);
  });
});

describe("dateInFinanceBrowseRange", () => {
  it("prüft Von/Bis inclusive", () => {
    expect(dateInFinanceBrowseRange("2026-06-15", "2026-06-01", "2026-06-30")).toBe(true);
    expect(dateInFinanceBrowseRange("2026-05-31", "2026-06-01", "")).toBe(false);
    expect(dateInFinanceBrowseRange("2026-07-01", "", "2026-06-30")).toBe(false);
  });
});
