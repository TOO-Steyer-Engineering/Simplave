import { describe, expect, it } from "vitest";
import { parseActualFamiliesBrowseQuery } from "@/app/(main)/dashboard/finance/actual-families-comparison/_lib/actual-families-client-query";

describe("parseActualFamiliesBrowseQuery", () => {
  const defaultMonth = "2026-06";
  const defaultScenarioId = "scenario-1";

  it("defaults monthTo to month when omitted", () => {
    const q = parseActualFamiliesBrowseQuery({}, defaultMonth, defaultScenarioId);
    expect(q.month).toBe(defaultMonth);
    expect(q.monthTo).toBe(defaultMonth);
  });

  it("normalizes month range when monthTo is before month", () => {
    const q = parseActualFamiliesBrowseQuery(
      { month: "2026-08", monthTo: "2026-05" },
      defaultMonth,
      defaultScenarioId,
    );
    expect(q.month).toBe("2026-05");
    expect(q.monthTo).toBe("2026-08");
  });

  it("keeps monthTo when after month", () => {
    const q = parseActualFamiliesBrowseQuery(
      { month: "2026-03", monthTo: "2026-06" },
      defaultMonth,
      defaultScenarioId,
    );
    expect(q.month).toBe("2026-03");
    expect(q.monthTo).toBe("2026-06");
  });
});
