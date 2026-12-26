import { describe, expect, it } from "vitest";
import { financeSteeringQueryToApLiabilitiesSteeringQuery } from "../finance-trend-comparison-query";

describe("financeSteeringQueryToApLiabilitiesSteeringQuery", () => {
  it("maps movement window to AP steering process window and as-of to window end", () => {
    const q = {
      from: "2025-03-01",
      to: "2025-03-31",
      granularity: "month" as const,
      customerId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      receivablesStatus: undefined,
      paymentStatus: "succeeded" as const,
    };
    const ap = financeSteeringQueryToApLiabilitiesSteeringQuery(q);
    expect(ap.asOf).toBe("2025-03-31");
    expect(ap.processFrom).toBe("2025-03-01");
    expect(ap.processTo).toBe("2025-03-31");
    expect(ap.vendorId).toBeUndefined();
    expect(ap.legalEntityId).toBeUndefined();
    expect(ap.apStatus).toBeUndefined();
  });
});
