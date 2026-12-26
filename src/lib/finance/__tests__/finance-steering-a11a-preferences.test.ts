import { describe, expect, it } from "vitest";
import type { FinanceSteeringExternalDeliveryPreferencesRow } from "../finance-steering-a11a-preferences";
import { normalizeFinanceSteeringExternalPreferencesRow } from "../finance-steering-a11a-preferences";

describe("finance-steering-a11a-preferences", () => {
  it("normalizes null row to defaults", () => {
    const n = normalizeFinanceSteeringExternalPreferencesRow(null, "t1", "u1");
    expect(n.email_enabled).toBe(false);
    expect(n.email_frequency).toBe("off");
    expect(n.push_enabled).toBe(false);
    expect(n.push_frequency).toBe("off");
    expect(n.from_email_account_id).toBeNull();
  });

  it("parses invalid frequency to off", () => {
    const raw = {
      tenant_id: "t",
      user_id: "u",
      email_enabled: true,
      email_frequency: "bogus",
      push_enabled: false,
      push_frequency: "off",
      from_email_account_id: null,
      updated_at: "2026-01-01",
    } as unknown as FinanceSteeringExternalDeliveryPreferencesRow;
    const n = normalizeFinanceSteeringExternalPreferencesRow(raw, "t", "u");
    expect(n.email_frequency).toBe("off");
  });
});
