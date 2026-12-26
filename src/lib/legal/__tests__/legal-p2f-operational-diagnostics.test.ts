/**
 * P2.Final: Operational diagnostics aggregation (pure helpers).
 */

import { describe, expect, it } from "vitest";
import { aggregateHealthForDiagnostics } from "../governance-work-queue";

describe("aggregateHealthForDiagnostics", () => {
  it("counts severities and groups by checkKey", () => {
    const h = aggregateHealthForDiagnostics([
      { severity: "critical", checkKey: "a", message: "m1" },
      { severity: "critical", checkKey: "a", message: "m2" },
      { severity: "warning", checkKey: "b", message: "m3" },
      { severity: "info", checkKey: "c", message: "m4" },
    ]);
    expect(h.critical).toBe(2);
    expect(h.warning).toBe(1);
    expect(h.info).toBe(1);
    expect(h.byCheckKey).toEqual({ a: 2, b: 1, c: 1 });
  });
});
