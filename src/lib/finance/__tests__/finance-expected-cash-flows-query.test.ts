import { describe, expect, it } from "vitest";
import {
  parseFinanceExpectedCashFlowsQuery,
  serializeFinanceExpectedCashFlowsQuery,
} from "../finance-expected-cash-flows-query";

describe("finance-expected-cash-flows-query", () => {
  it("roundtrips GET params", () => {
    const q = parseFinanceExpectedCashFlowsQuery({
      asOf: "2025-06-15",
      procFrom: "2025-06-01",
      procTo: "2025-06-30",
    });
    const sp = serializeFinanceExpectedCashFlowsQuery(q);
    const q2 = parseFinanceExpectedCashFlowsQuery(Object.fromEntries(sp.entries()));
    expect(q2.asOf).toBe(q.asOf);
    expect(q2.processFrom).toBe(q.processFrom);
    expect(q2.processTo).toBe(q.processTo);
  });
});
