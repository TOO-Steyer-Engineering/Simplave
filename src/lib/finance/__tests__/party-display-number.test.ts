import { describe, expect, it } from "vitest";
import { formatPartyDisplayNumber } from "../party-display-number";

describe("formatPartyDisplayNumber", () => {
  it("prefixes customer numbers with K- unless already prefixed", () => {
    expect(formatPartyDisplayNumber("customer", "SP-3")).toBe("K-SP-3");
    expect(formatPartyDisplayNumber("customer", "K-SP-3")).toBe("K-SP-3");
  });

  it("prefixes vendor numbers with L- unless already prefixed", () => {
    expect(formatPartyDisplayNumber("vendor", "SP-3")).toBe("L-SP-3");
    expect(formatPartyDisplayNumber("vendor", "L-SP-3")).toBe("L-SP-3");
  });

  it("returns null for empty values", () => {
    expect(formatPartyDisplayNumber("customer", null)).toBeNull();
    expect(formatPartyDisplayNumber("vendor", "  ")).toBeNull();
  });
});
