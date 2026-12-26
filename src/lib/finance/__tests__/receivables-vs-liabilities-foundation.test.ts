import { describe, expect, it } from "vitest";
import {
  evaluateCrossDomainMinorAmountAggregation,
  parseIsoDateOrNull,
} from "../receivables-vs-liabilities-foundation";

describe("receivables-vs-liabilities-foundation", () => {
  it("parseIsoDateOrNull accepts YYYY-MM-DD only", () => {
    expect(parseIsoDateOrNull("2026-03-26")).toBe("2026-03-26");
    expect(parseIsoDateOrNull("")).toBeNull();
    expect(parseIsoDateOrNull("  ")).toBeNull();
    expect(parseIsoDateOrNull("2026-3-26")).toBeNull();
    expect(parseIsoDateOrNull("26-03-2026")).toBeNull();
  });

  it("evaluateCrossDomainMinorAmountAggregation allows single currency", () => {
    expect(evaluateCrossDomainMinorAmountAggregation(["EUR", "EUR"])).toEqual({
      kind: "allowed_single_currency",
      currencyCode: "EUR",
    });
  });

  it("evaluateCrossDomainMinorAmountAggregation forbids mixed currencies", () => {
    const r = evaluateCrossDomainMinorAmountAggregation(["EUR", "USD"]);
    expect(r.kind).toBe("forbidden_mixed_currency");
    if (r.kind === "forbidden_mixed_currency") {
      expect([...r.currencyCodes].sort()).toEqual(["EUR", "USD"]);
    }
  });
});
