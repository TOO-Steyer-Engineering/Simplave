import { describe, expect, it } from "vitest";
import {
  parseFinanceSnapshotBundleQuery,
  snapshotBundleQueryStringFromCentralSteeringQuery,
} from "@/lib/finance/finance-snapshot-bundle-query";

function sp(qs: string): Record<string, string | string[] | undefined> {
  const p = new URLSearchParams(qs);
  const raw: Record<string, string> = {};
  p.forEach((v, k) => {
    if (!(k in raw)) raw[k] = v;
  });
  return raw;
}

describe("snapshotBundleQueryStringFromCentralSteeringQuery (FMP2P1)", () => {
  it("serialisiert grain=week wie die Snapshot-Bundle-Seite", () => {
    const qs = snapshotBundleQueryStringFromCentralSteeringQuery({
      asOf: "2025-03-31",
      processFrom: "2025-03-01",
      processTo: "2025-03-31",
      trendGranularity: "week",
    });
    expect(qs).toContain("grain=week");
    const parsed = parseFinanceSnapshotBundleQuery(sp(qs));
    expect(parsed.trendGranularity).toBe("week");
  });

  it("ist ohne trendGranularity mit Default-Monat parse-kompatibel", () => {
    const qs = snapshotBundleQueryStringFromCentralSteeringQuery({
      asOf: "2025-03-31",
      processFrom: "2025-03-01",
      processTo: "2025-03-31",
    });
    expect(qs).not.toContain("grain=");
    const parsed = parseFinanceSnapshotBundleQuery(sp(qs));
    expect(parsed.trendGranularity).toBe("month");
  });
});
