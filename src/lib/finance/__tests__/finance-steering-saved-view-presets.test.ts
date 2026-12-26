import { describe, expect, it } from "vitest";
import {
  FINANCE_STEERING_STARTER_PRESETS,
  financeSteeringPresetQueryIsAllowedAtContractLevel,
} from "../finance-steering-saved-view-presets";

describe("finance-steering-saved-view-presets", () => {
  it("every shipped starter preset passes A4 contract-level comparison rules", () => {
    for (const p of FINANCE_STEERING_STARTER_PRESETS) {
      expect(financeSteeringPresetQueryIsAllowedAtContractLevel(p.query)).toBe(true);
    }
  });

  it("exposes four curated presets", () => {
    expect(FINANCE_STEERING_STARTER_PRESETS.length).toBe(4);
  });
});
