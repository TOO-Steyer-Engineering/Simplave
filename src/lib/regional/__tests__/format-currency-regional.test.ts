import { describe, expect, it } from "vitest";
import { formatCurrencyRegional } from "../format";
import type { EffectiveRegionalSettings } from "../types";

describe("formatCurrencyRegional", () => {
  it("nutzt Tenant-Default, wenn Dokumentwährung fehlt", () => {
    const rs: EffectiveRegionalSettings = {
      intlLocale: "en-US",
      defaultCurrencyCode: "USD",
      dateStyle: "medium",
      timeStyle: "short",
      timezone: "America/New_York",
    };
    const s = formatCurrencyRegional(rs, 12_345, null);
    expect(s).toContain("123.45");
    expect(s).toMatch(/\$/);
  });

  it("bevorzugt explizite ISO-Dokumentwährung", () => {
    const rs: EffectiveRegionalSettings = {
      intlLocale: "de-DE",
      defaultCurrencyCode: "EUR",
      dateStyle: "medium",
      timeStyle: "short",
      timezone: "Europe/Berlin",
    };
    const s = formatCurrencyRegional(rs, 10_000, "CHF");
    expect(s).toMatch(/CHF|Fr\./);
  });
});
