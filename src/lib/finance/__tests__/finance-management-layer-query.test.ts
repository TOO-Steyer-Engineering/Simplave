import { describe, expect, it } from "vitest";
import {
  parseFinanceManagementLayerQuery,
  serializeFinanceManagementLayerQuery,
} from "../finance-management-layer-query";

describe("finance-management-layer-query", () => {
  it("roundtrips GET params", () => {
    const q = parseFinanceManagementLayerQuery({
      asOf: "2025-03-01",
      procFrom: "2025-01-01",
      procTo: "2025-03-31",
    });
    const sp = serializeFinanceManagementLayerQuery(q);
    const q2 = parseFinanceManagementLayerQuery(Object.fromEntries(sp.entries()));
    expect(q2.asOf).toBe(q.asOf);
    expect(q2.processFrom).toBe(q.processFrom);
    expect(q2.processTo).toBe(q.processTo);
  });
});
