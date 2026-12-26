import { describe, expect, it } from "vitest";
import { financeSteeringA12aDigestFrequencyMatchesPeriodKey } from "../finance-steering-a11a-digest";

describe("financeSteeringA12aDigestFrequencyMatchesPeriodKey", () => {
  it("matches daily period key with digest_daily", () => {
    expect(financeSteeringA12aDigestFrequencyMatchesPeriodKey("2026-04-10", "digest_daily")).toBe(true);
  });

  it("rejects weekly period key for digest_daily", () => {
    expect(financeSteeringA12aDigestFrequencyMatchesPeriodKey("2026-W15", "digest_daily")).toBe(false);
  });

  it("matches weekly period key with digest_weekly", () => {
    expect(financeSteeringA12aDigestFrequencyMatchesPeriodKey("2026-W15", "digest_weekly")).toBe(true);
  });

  it("rejects immediate frequency", () => {
    expect(financeSteeringA12aDigestFrequencyMatchesPeriodKey("2026-04-10", "immediate")).toBe(false);
  });
});
