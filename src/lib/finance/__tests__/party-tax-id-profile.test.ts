/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  overridesForCountry,
  resolveEffectiveTaxIdProfile,
} from "../party-tax-id-profile";

describe("overridesForCountry", () => {
  it("filters by uppercased country and strips countryCode", () => {
    const rows = [
      { countryCode: "DE", slot: 1 as const, labelOverride: "A" },
      { countryCode: "SK", slot: 1 as const, labelOverride: "B" },
    ];
    expect(overridesForCountry(rows, "de")).toEqual([
      { slot: 1, labelOverride: "A" },
    ]);
    expect(overridesForCountry(rows, "")).toEqual([]);
  });
});

describe("resolveEffectiveTaxIdProfile", () => {
  it("applies label and required overrides", () => {
    const p = resolveEffectiveTaxIdProfile("DE", [
      { slot: 1, labelOverride: "USt custom", requiredOverride: true },
    ]);
    expect(p.slots[0]?.labelOverride).toBe("USt custom");
    expect(p.slots[0]?.required).toBe(true);
    expect(p.slots[0]?.enabled).toBe(true);
  });

  it("hides disabled slots", () => {
    const p = resolveEffectiveTaxIdProfile("DE", [{ slot: 2, enabled: false }]);
    expect(p.slots.map((s) => s.slot)).toEqual([1]);
  });

  it("ignores override for slots not in catalog", () => {
    const p = resolveEffectiveTaxIdProfile("KZ", [
      { slot: 4, enabled: true, labelOverride: "X" },
    ]);
    expect(p.slots.every((s) => s.slot !== 4)).toBe(true);
  });
});
