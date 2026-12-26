import { describe, expect, it } from "vitest";
import {
  defaultInputDateRange,
  isIsoDateOnly,
  parseInputDateRange,
} from "../project-cost-forecast-input-read-model";

describe("isIsoDateOnly", () => {
  it("akzeptiert gültige YYYY-MM-DD", () => {
    expect(isIsoDateOnly("2026-03-15")).toBe(true);
  });

  it("lehnt ungültige Formate ab", () => {
    expect(isIsoDateOnly("15-03-2026")).toBe(false);
    expect(isIsoDateOnly("")).toBe(false);
  });
});

describe("parseInputDateRange", () => {
  it("nutzt übergebene Grenzen wenn gültig", () => {
    const r = parseInputDateRange("2026-01-01", "2026-01-31");
    expect(r.from).toBe("2026-01-01");
    expect(r.to).toBe("2026-01-31");
  });

  it("fällt auf Default zurück wenn from > to", () => {
    const d = defaultInputDateRange();
    const r = parseInputDateRange("2026-12-01", "2026-01-01");
    expect(r.from).toBe(d.from);
    expect(r.to).toBe(d.to);
  });
});

describe("defaultInputDateRange", () => {
  it("liefert drei aufeinanderfolgende Monate ab Monatsanfang", () => {
    const r = defaultInputDateRange();
    expect(isIsoDateOnly(r.from)).toBe(true);
    expect(isIsoDateOnly(r.to)).toBe(true);
    expect(r.from <= r.to).toBe(true);
    const [y, m] = r.from.split("-").map(Number);
    const fromD = new Date(Date.UTC(y, m - 1, 1));
    const toD = new Date(r.to + "T12:00:00.000Z");
    const diffMonths =
      (toD.getUTCFullYear() - fromD.getUTCFullYear()) * 12 + (toD.getUTCMonth() - fromD.getUTCMonth());
    expect(diffMonths).toBeGreaterThanOrEqual(2);
  });
});
