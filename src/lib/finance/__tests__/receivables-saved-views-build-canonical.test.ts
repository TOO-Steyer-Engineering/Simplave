import { describe, expect, it } from "vitest";
import {
  buildOpenItemsCanonicalQueryFromPageParams,
  openItemsCanonicalToQueryString,
} from "../receivables-saved-views";

describe("buildOpenItemsCanonicalQueryFromPageParams", () => {
  it("matches round-trip with openItemsCanonicalToQueryString for a typical filter set", () => {
    const q = buildOpenItemsCanonicalQueryFromPageParams({
      overdueOne: true,
      dunningEligibleOnly: false,
      search: "INV-1",
      customerId: "cust-uuid",
      agingBucket: "61_90",
      receivablesStatus: "overdue",
      minAmountRaw: "100.5",
      priorityBand: "high",
      evaluationDate: "2025-06-01",
      dueSlice: "overdue",
      dueSliceRaw: "overdue",
    });
    const qs = openItemsCanonicalToQueryString(q);
    const sp = new URLSearchParams(qs);
    expect(sp.get("overdue")).toBe("1");
    expect(sp.get("q")).toBe("INV-1");
    expect(sp.get("customer")).toBe("cust-uuid");
    expect(sp.get("aging")).toBe("61_90");
    expect(sp.get("status")).toBe("overdue");
    expect(sp.get("minAmount")).toBe("100.5");
    expect(sp.get("priority")).toBe("high");
    expect(sp.get("asOf")).toBe("2025-06-01");
    expect(sp.get("dueSlice")).toBe("overdue");
  });

  it("omits invalid dueSlice when parseOpenItemsDueSlice would reject", () => {
    const q = buildOpenItemsCanonicalQueryFromPageParams({
      overdueOne: false,
      dunningEligibleOnly: false,
      dueSlice: null,
      dueSliceRaw: "bogus",
    });
    expect(q.dueSlice).toBeUndefined();
  });

  it("includes legacyDunning in round-trip like Open Items / export", () => {
    const q = buildOpenItemsCanonicalQueryFromPageParams({
      overdueOne: false,
      dunningEligibleOnly: false,
      legacyDunningActiveOnly: true,
    });
    expect(q.legacyDunning).toBe("1");
    const sp = new URLSearchParams(openItemsCanonicalToQueryString(q));
    expect(sp.get("legacyDunning")).toBe("1");
  });
});
