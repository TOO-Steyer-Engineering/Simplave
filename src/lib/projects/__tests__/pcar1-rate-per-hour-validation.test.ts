import { describe, expect, it } from "vitest";
import {
  formatMinorAsRateInput,
  parseRatePerHourMinorInput,
  PCAR1_RATE_PER_HOUR_MINOR_MAX,
} from "../pcar1-rate-per-hour-validation";

describe("PLCA1 P7A — rate_per_hour_minor validation", () => {
  it("parses empty as null", () => {
    expect(parseRatePerHourMinorInput("", "EUR")).toEqual({ ok: true, value: null });
    expect(parseRatePerHourMinorInput("  ", "EUR")).toEqual({ ok: true, value: null });
  });

  it("parses EUR minor units (2 decimals)", () => {
    expect(parseRatePerHourMinorInput("10,50", "EUR")).toEqual({ ok: true, value: BigInt(1050) });
    expect(parseRatePerHourMinorInput("0.99", "EUR")).toEqual({ ok: true, value: BigInt(99) });
  });

  it("rejects too many fractional digits for EUR", () => {
    const r = parseRatePerHourMinorInput("1.001", "EUR");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errorCode).toBe("FRACTION_TOO_LONG");
  });

  it("parses JPY as integer minor", () => {
    expect(parseRatePerHourMinorInput("5000", "JPY")).toEqual({ ok: true, value: BigInt(5000) });
    expect(parseRatePerHourMinorInput("100.00", "JPY")).toEqual({ ok: true, value: BigInt(100) });
    const r = parseRatePerHourMinorInput("100.5", "JPY");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errorCode).toBe("NOT_INTEGER_FOR_CURRENCY");
  });

  it("rejects negatives and invalid format", () => {
    expect(parseRatePerHourMinorInput("-1", "EUR").ok).toBe(false);
    expect(parseRatePerHourMinorInput("abc", "EUR").ok).toBe(false);
  });

  it("rejects values above max", () => {
    const tooBig = (PCAR1_RATE_PER_HOUR_MINOR_MAX + BigInt(1)).toString();
    const r = parseRatePerHourMinorInput(tooBig, "JPY");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errorCode).toBe("TOO_LARGE");
  });

  it("formats minor back for inputs", () => {
    expect(formatMinorAsRateInput(BigInt(1050), "EUR")).toBe("10.5");
    expect(formatMinorAsRateInput(BigInt(1000), "EUR")).toBe("10");
    expect(formatMinorAsRateInput(BigInt(5000), "JPY")).toBe("5000");
    expect(formatMinorAsRateInput(null, "EUR")).toBe("");
  });
});
