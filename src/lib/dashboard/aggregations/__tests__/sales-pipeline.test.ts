import { describe, expect, it } from "vitest";
import { aggregateDealsByStage } from "@/lib/dashboard/aggregations/sales-pipeline";

describe("aggregateDealsByStage", () => {
  it("counts deals per stage ordered by sort_order incl. empty stages", () => {
    const segments = aggregateDealsByStage(
      [{ stage_id: "s2" }, { stage_id: "s1" }, { stage_id: "s2" }],
      [
        { id: "s2", label: "Qualified", sort_order: 20 },
        { id: "s1", label: "New", sort_order: 10 },
        { id: "s3", label: "Won", sort_order: 30 },
      ],
    );
    expect(segments).toEqual([
      { label: "New", value: 1 },
      { label: "Qualified", value: 2 },
      { label: "Won", value: 0 },
    ]);
  });

  it("ignores deals whose stage is unknown", () => {
    const segments = aggregateDealsByStage(
      [{ stage_id: "ghost" }],
      [{ id: "s1", label: "New", sort_order: 10 }],
    );
    expect(segments).toEqual([{ label: "New", value: 0 }]);
  });
});
