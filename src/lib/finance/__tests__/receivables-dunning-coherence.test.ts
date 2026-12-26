import { describe, expect, it } from "vitest";
import { deriveCanonicalDunningEligibility } from "../receivables-dunning-coherence";

describe("deriveCanonicalDunningEligibility", () => {
  it("ist true nur bei Überfälligkeit und positivem offenen Betrag", () => {
    expect(deriveCanonicalDunningEligibility(true, 100)).toBe(true);
    expect(deriveCanonicalDunningEligibility(true, 0)).toBe(false);
    expect(deriveCanonicalDunningEligibility(false, 100)).toBe(false);
    expect(deriveCanonicalDunningEligibility(false, 0)).toBe(false);
  });
});
