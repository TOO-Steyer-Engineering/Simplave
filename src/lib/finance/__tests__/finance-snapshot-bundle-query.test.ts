import { describe, expect, it } from "vitest";
import {
  parseFinanceSnapshotBundleQuery,
  serializeFinanceSnapshotBundleQuery,
} from "../finance-snapshot-bundle-query";
import {
  snapshotBundleQueryToCentralSteeringQuery,
  snapshotBundleQueryToFinanceSteeringQuery,
} from "../finance-snapshot-bundle-loader";

describe("finance-snapshot-bundle-query", () => {
  it("roundtrips GET params including grain", () => {
    const q = parseFinanceSnapshotBundleQuery({
      asOf: "2026-02-01",
      procFrom: "2026-01-01",
      procTo: "2026-02-28",
      grain: "week",
    });
    expect(q.trendGranularity).toBe("week");
    const sp = serializeFinanceSnapshotBundleQuery(q);
    const q2 = parseFinanceSnapshotBundleQuery(Object.fromEntries(sp.entries()));
    expect(q2.asOf).toBe(q.asOf);
    expect(q2.processFrom).toBe(q.processFrom);
    expect(q2.processTo).toBe(q.processTo);
    expect(q2.trendGranularity).toBe("week");
  });

  it("defaults grain to month", () => {
    const q = parseFinanceSnapshotBundleQuery({
      asOf: "2026-02-01",
      procFrom: "2026-01-01",
      procTo: "2026-02-28",
    });
    expect(q.trendGranularity).toBe("month");
  });
});

describe("finance-snapshot-bundle-loader mapping", () => {
  it("maps snapshot query to steering without new KPI fields", () => {
    const q = parseFinanceSnapshotBundleQuery({
      asOf: "2026-02-28",
      procFrom: "2026-01-01",
      procTo: "2026-02-28",
      grain: "month",
      customer: "550e8400-e29b-41d4-a716-446655440000",
    });
    const steering = snapshotBundleQueryToFinanceSteeringQuery(q);
    expect(steering.from).toBe(q.processFrom);
    expect(steering.to).toBe(q.processTo);
    expect(steering.granularity).toBe("month");
    expect(steering.customerId).toBe(q.customerId);
    expect(steering.paymentStatus).toBe("succeeded");

    const central = snapshotBundleQueryToCentralSteeringQuery(q);
    expect(central.asOf).toBe(q.asOf);
    expect("trendGranularity" in central).toBe(false);
  });
});
