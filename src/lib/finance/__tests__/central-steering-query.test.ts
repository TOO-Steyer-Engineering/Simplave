import { describe, expect, it } from "vitest";
import { parseCentralSteeringQuery, serializeCentralSteeringQuery } from "../central-steering-query";

describe("central-steering-query", () => {
  it("parses and round-trips known keys", () => {
    const q = parseCentralSteeringQuery({
      asOf: "2026-03-01",
      procFrom: "2026-03-01",
      procTo: "2026-03-31",
      vendorId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      legalEntityId: "11111111-2222-4333-8444-555555555555",
      apStatus: "open",
      customer: "99999999-aaaa-4bbb-8ccc-dddddddddddd",
    });
    expect(q.asOf).toBe("2026-03-01");
    expect(q.processFrom).toBe("2026-03-01");
    expect(q.processTo).toBe("2026-03-31");
    expect(q.vendorId).toBe("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
    expect(q.legalEntityId).toBe("11111111-2222-4333-8444-555555555555");
    expect(q.apStatus).toBe("open");
    expect(q.customerId).toBe("99999999-aaaa-4bbb-8ccc-dddddddddddd");

    const back = parseCentralSteeringQuery(Object.fromEntries(serializeCentralSteeringQuery(q).entries()));
    expect(back).toEqual(q);
  });

  it("ignores invalid customer string", () => {
    const q = parseCentralSteeringQuery({ customer: "not-a-uuid" });
    expect(q.customerId).toBeUndefined();
  });

  it("accepts grain week or month; invalid grain yields undefined (default month applied in steering mapping)", () => {
    expect(parseCentralSteeringQuery({ grain: "week" }).trendGranularity).toBe("week");
    expect(parseCentralSteeringQuery({ grain: "month" }).trendGranularity).toBe("month");
    expect(parseCentralSteeringQuery({ grain: "quarter" }).trendGranularity).toBeUndefined();
    expect(parseCentralSteeringQuery({}).trendGranularity).toBeUndefined();
  });
});
