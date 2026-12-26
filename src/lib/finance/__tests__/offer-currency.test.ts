import { describe, expect, it } from "vitest";
import { resolveOfferCurrencyCode } from "../offer-currency";

describe("resolveOfferCurrencyCode", () => {
  it("keeps an explicit ISO code instead of the tenant default", () => {
    expect(resolveOfferCurrencyCode("eur", "KZT")).toBe("EUR");
    expect(resolveOfferCurrencyCode("USD", "KZT")).toBe("USD");
  });

  it("falls back to the tenant default when the value is empty", () => {
    expect(resolveOfferCurrencyCode("", "KZT")).toBe("KZT");
    expect(resolveOfferCurrencyCode("  ", "CHF")).toBe("CHF");
    expect(resolveOfferCurrencyCode(null, "KZT")).toBe("KZT");
  });

  it("rejects non-ISO values", () => {
    expect(resolveOfferCurrencyCode("tenge", "KZT")).toBe("KZT");
    expect(resolveOfferCurrencyCode("EU", "EUR")).toBe("EUR");
  });
});
