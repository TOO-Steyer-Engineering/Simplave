import { describe, expect, it } from "vitest";
import {
  loadFinanceSnapshotBundlePageData,
  snapshotBundleQueryToCentralSteeringQuery,
  snapshotBundleQueryToFinanceSteeringQuery,
} from "@/lib/finance/finance-snapshot-bundle-loader";

describe("finance-snapshot-bundle-loader", () => {
  it("exposes async loader for page composition", () => {
    expect(loadFinanceSnapshotBundlePageData.constructor.name).toBe("AsyncFunction");
  });

  it("maps bundle query to central steering (drops trend grain only)", () => {
    const c = snapshotBundleQueryToCentralSteeringQuery({
      asOf: "2025-06-30",
      processFrom: "2025-06-01",
      processTo: "2025-06-30",
      trendGranularity: "week",
    });
    expect(c.asOf).toBe("2025-06-30");
    expect(c.processFrom).toBe("2025-06-01");
    expect(c.processTo).toBe("2025-06-30");
  });

  it("maps bundle query to finance steering for trend loader", () => {
    const s = snapshotBundleQueryToFinanceSteeringQuery({
      asOf: "2025-06-30",
      processFrom: "2025-06-01",
      processTo: "2025-06-30",
      trendGranularity: "month",
    });
    expect(s.from).toBe("2025-06-01");
    expect(s.to).toBe("2025-06-30");
    expect(s.granularity).toBe("month");
    expect(s.paymentStatus).toBe("succeeded");
  });
});
