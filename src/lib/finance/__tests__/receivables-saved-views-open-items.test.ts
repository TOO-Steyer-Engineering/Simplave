import { describe, expect, it } from "vitest";
import {
  openItemsCanonicalToQueryString,
  parseOpenItemsFiltersFromStored,
} from "../receivables-saved-views";

describe("receivables-saved-views open items canonical query", () => {
  it("parses and serializes asOf and dueSlice with the same rules as the Open Items page", () => {
    const parsed = parseOpenItemsFiltersFromStored({
      asOf: "2025-06-01",
      dueSlice: "overdue",
      dunning: "1",
      priority: "high",
    });
    expect(parsed.asOf).toBe("2025-06-01");
    expect(parsed.dueSlice).toBe("overdue");
    expect(parsed.dunning).toBe("1");
    expect(parsed.priority).toBe("high");
    const qs = openItemsCanonicalToQueryString(parsed);
    const sp = new URLSearchParams(qs);
    expect(sp.get("asOf")).toBe("2025-06-01");
    expect(sp.get("dueSlice")).toBe("overdue");
    expect(sp.get("dunning")).toBe("1");
    expect(sp.get("priority")).toBe("high");
  });

  it("rejects invalid asOf and invalid dueSlice", () => {
    const a = parseOpenItemsFiltersFromStored({ asOf: "not-a-date", dueSlice: "overdue" });
    expect(a.asOf).toBeUndefined();
    expect(a.dueSlice).toBe("overdue");
    const b = parseOpenItemsFiltersFromStored({ dueSlice: "invalid_slice" });
    expect(b.dueSlice).toBeUndefined();
  });

  it("parses and serializes legacyDunning with the same rules as the Open Items page", () => {
    const parsed = parseOpenItemsFiltersFromStored({ legacyDunning: "1", priority: "medium" });
    expect(parsed.legacyDunning).toBe("1");
    expect(parsed.priority).toBe("medium");
    const sp = new URLSearchParams(openItemsCanonicalToQueryString(parsed));
    expect(sp.get("legacyDunning")).toBe("1");
    expect(sp.get("priority")).toBe("medium");
  });
});
