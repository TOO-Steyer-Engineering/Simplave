import { describe, expect, it } from "vitest";
import {
  loadFinanceTrendComparisonPageData,
  type FinanceTrendComparisonPageData,
} from "../finance-trend-comparison-loader";

describe("finance-trend-comparison-loader", () => {
  it("exposes async loader for page composition", () => {
    expect(loadFinanceTrendComparisonPageData.constructor.name).toBe("AsyncFunction");
  });

  it("page data contract includes executed outflow series (type-level)", () => {
    const k: keyof FinanceTrendComparisonPageData = "executedOutflowSeries";
    expect(k).toBe("executedOutflowSeries");
  });
});
