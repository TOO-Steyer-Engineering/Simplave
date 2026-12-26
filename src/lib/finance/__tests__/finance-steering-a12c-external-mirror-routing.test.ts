import { describe, expect, it } from "vitest";
import type { FinanceSteeringExternalDeliveryPreferencesRow } from "../finance-steering-a11a-preferences";
import { financeSteeringExternalResolveImmediateMirrorChannel } from "../finance-steering-a12c-external-mirror-routing";

function prefs(p: Partial<FinanceSteeringExternalDeliveryPreferencesRow>): FinanceSteeringExternalDeliveryPreferencesRow {
  return {
    tenant_id: "t",
    user_id: "u",
    email_enabled: false,
    email_frequency: "off",
    push_enabled: false,
    push_frequency: "off",
    from_email_account_id: null,
    updated_at: "2026-01-01",
    ...p,
  };
}

describe("finance-steering-a12c-external-mirror-routing", () => {
  it("prefers push when both immediate channels are eligible for escalation", () => {
    const ch = financeSteeringExternalResolveImmediateMirrorChannel({
      kind: "escalation",
      tenantEmailAllowed: true,
      tenantPushAllowed: true,
      prefs: prefs({
        email_enabled: true,
        email_frequency: "immediate",
        push_enabled: true,
        push_frequency: "immediate",
      }),
    });
    expect(ch).toBe("push");
  });

  it("falls back to email when push is not opted in", () => {
    const ch = financeSteeringExternalResolveImmediateMirrorChannel({
      kind: "escalation",
      tenantEmailAllowed: true,
      tenantPushAllowed: true,
      prefs: prefs({
        email_enabled: true,
        email_frequency: "immediate",
        push_enabled: false,
        push_frequency: "off",
      }),
    });
    expect(ch).toBe("email");
  });

  it("uses email for reminder when push does not support kind", () => {
    const ch = financeSteeringExternalResolveImmediateMirrorChannel({
      kind: "reminder",
      tenantEmailAllowed: true,
      tenantPushAllowed: true,
      prefs: prefs({
        email_enabled: true,
        email_frequency: "immediate",
        push_enabled: true,
        push_frequency: "immediate",
      }),
    });
    expect(ch).toBe("email");
  });

  it("returns null when tenant blocks all externals", () => {
    const ch = financeSteeringExternalResolveImmediateMirrorChannel({
      kind: "escalation",
      tenantEmailAllowed: false,
      tenantPushAllowed: false,
      prefs: prefs({
        email_enabled: true,
        email_frequency: "immediate",
        push_enabled: true,
        push_frequency: "immediate",
      }),
    });
    expect(ch).toBe(null);
  });
});
