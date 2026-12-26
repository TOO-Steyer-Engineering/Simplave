import { describe, expect, it } from "vitest";
import { apAgingToSegments } from "@/lib/dashboard/aggregations/ap-cashflow";

describe("apAgingToSegments", () => {
  it("maps minor sums to major units with labels and colors, preserving order", () => {
    const segments = apAgingToSegments(
      [
        { bucket: "current", count: 2, sumRemainingMinor: 12345 },
        { bucket: "90_plus", count: 1, sumRemainingMinor: 5000 },
      ],
      (b) => (b === "current" ? "Current" : "90+ days"),
      (b) => (b === "current" ? "#35a684" : "#c8595c"),
    );
    expect(segments).toEqual([
      { label: "Current", value: 123.45, color: "#35a684" },
      { label: "90+ days", value: 50, color: "#c8595c" },
    ]);
  });

  it("returns empty for empty input", () => {
    expect(apAgingToSegments([], (b) => b, () => undefined)).toEqual([]);
  });
});
