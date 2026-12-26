import { describe, expect, it } from "vitest";
import {
  assertOrgPresetTemplatesContractSafe,
  FINANCE_STEERING_ORG_PRESET_TEMPLATES,
  financeSteeringOrgPresetTemplateById,
} from "../finance-steering-org-preset-templates";
import { financeSteeringPresetQueryIsAllowedAtContractLevel } from "../finance-steering-saved-view-presets";

describe("finance-steering-org-preset-templates", () => {
  it("registers a small curated set with unique template ids", () => {
    expect(FINANCE_STEERING_ORG_PRESET_TEMPLATES.length).toBeGreaterThanOrEqual(2);
    const ids = FINANCE_STEERING_ORG_PRESET_TEMPLATES.map((t) => t.templateId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every template query satisfies A4 contract checks", () => {
    assertOrgPresetTemplatesContractSafe();
    for (const t of FINANCE_STEERING_ORG_PRESET_TEMPLATES) {
      expect(financeSteeringPresetQueryIsAllowedAtContractLevel(t.query)).toBe(true);
    }
  });

  it("financeSteeringOrgPresetTemplateById resolves known ids", () => {
    expect(financeSteeringOrgPresetTemplateById("a6_tenant_cash_in_vs_outflow_30d")).toBeDefined();
    expect(financeSteeringOrgPresetTemplateById("missing")).toBeUndefined();
  });
});
