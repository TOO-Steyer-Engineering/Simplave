import { describe, expect, it } from "vitest";
import {
  centralSteeringQueryToFinanceSteeringQuery,
  financeSteeringQueryToCentralSteeringQuery,
} from "./finance-trend-comparison-query";

describe("centralSteeringQueryToFinanceSteeringQuery (FSML1)", () => {
  it("maps movement window and customer; default granularity month", () => {
    const q = {
      asOf: "2026-03-31",
      processFrom: "2026-03-01",
      processTo: "2026-03-31",
      customerId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" as const,
    };
    const fs = centralSteeringQueryToFinanceSteeringQuery(q);
    expect(fs.from).toBe("2026-03-01");
    expect(fs.to).toBe("2026-03-31");
    expect(fs.granularity).toBe("month");
    expect(fs.customerId).toBe(q.customerId);
    expect(fs.paymentStatus).toBe("succeeded");
    expect(fs.receivablesStatus).toBeUndefined();
  });

  it("uses trendGranularity week when set", () => {
    const fs = centralSteeringQueryToFinanceSteeringQuery({
      asOf: "2026-03-31",
      processFrom: "2026-03-01",
      processTo: "2026-03-31",
      trendGranularity: "week",
    });
    expect(fs.granularity).toBe("week");
  });
});

describe("financeSteeringQueryToCentralSteeringQuery round-trip grain", () => {
  it("preserves granularity on central query", () => {
    const central = financeSteeringQueryToCentralSteeringQuery({
      from: "2026-01-01",
      to: "2026-03-31",
      granularity: "week",
      paymentStatus: "succeeded",
    });
    expect(central.trendGranularity).toBe("week");
  });
});
