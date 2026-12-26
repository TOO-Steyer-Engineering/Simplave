import { describe, expect, it } from "vitest";
import {
  defaultProcessWindowForAsOf,
  parseApLiabilitiesSteeringQuery,
  serializeApLiabilitiesSteeringQuery,
  appendApAccountsPayableListContext,
} from "../ap-liabilities-steering-query";

describe("ap-liabilities-steering-query", () => {
  it("parses defaults and round-trips serialize", () => {
    const q = parseApLiabilitiesSteeringQuery({});
    expect(q.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const sp = serializeApLiabilitiesSteeringQuery(q);
    const q2 = parseApLiabilitiesSteeringQuery({
      asOf: sp.get("asOf") ?? undefined,
      procFrom: sp.get("procFrom") ?? undefined,
      procTo: sp.get("procTo") ?? undefined,
    });
    expect(q2.asOf).toBe(q.asOf);
    expect(q2.processFrom).toBe(q.processFrom);
    expect(q2.processTo).toBe(q.processTo);
  });

  it("defaultProcessWindowForAsOf returns month bounds", () => {
    const { from, to } = defaultProcessWindowForAsOf("2026-03-15");
    expect(from).toBe("2026-03-01");
    expect(to).toBe("2026-03-31");
  });

  it("appendApAccountsPayableListContext preserves drilldown and adds context", () => {
    const href = appendApAccountsPayableListContext("/x?a=1", {
      asOf: "2026-01-10",
      vendorId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(href).toContain("asOf=2026-01-10");
    expect(href).toContain("vendorId=550e8400-e29b-41d4-a716-446655440000");
  });
});
