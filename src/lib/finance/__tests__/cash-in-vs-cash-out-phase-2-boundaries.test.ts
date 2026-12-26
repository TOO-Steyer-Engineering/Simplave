import { describe, expect, it } from "vitest";
import { phase2ProcessMovementAnchorsArePairwiseDistinct } from "../cash-in-vs-cash-out-phase-2-boundaries";

describe("cash-in-vs-cash-out-phase-2-boundaries", () => {
  it("requires three distinct time-window anchors for movement buckets", () => {
    const ok = phase2ProcessMovementAnchorsArePairwiseDistinct(
      { sumMinor: 0, currencyCode: "EUR", rowCount: 0, timeWindowAnchor: "executed_at" },
      { sumMinor: 0, currencyCode: "EUR", rowCount: 0, timeWindowAnchor: "vendor_payment_run_item_created_at" },
      { sumMinor: 0, currencyCode: "EUR", rowCount: 0, timeWindowAnchor: "expense_date" }
    );
    expect(ok).toBe(true);
  });

  it("rejects identical anchors when all set", () => {
    const bad = phase2ProcessMovementAnchorsArePairwiseDistinct(
      { sumMinor: 0, currencyCode: "EUR", rowCount: 0, timeWindowAnchor: "executed_at" },
      { sumMinor: 0, currencyCode: "EUR", rowCount: 0, timeWindowAnchor: "executed_at" },
      { sumMinor: 0, currencyCode: "EUR", rowCount: 0, timeWindowAnchor: "expense_date" }
    );
    expect(bad).toBe(false);
  });
});
