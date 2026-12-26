/**
 * P2.4: Policy Controls, Tenant Configuration & Automation Readiness
 * Spec: p2_4_policy_controls_tenant_configuration_automation_readiness
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getEffectiveTenantLegalRuntimePolicy,
  type EffectiveLegalRuntimePolicy,
} from "../policy-resolution";
import {
  updateTenantLegalRuntimePolicyAction,
  getEffectiveTenantLegalRuntimePolicyAction,
  triggerReminderRunAction,
} from "../actions";

vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn(() => mockSupabase),
}));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: vi.fn().mockResolvedValue(true),
}));

const mockSupabase = {
  auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
  schema: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  gte: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  insert: vi.fn().mockResolvedValue({ error: null }),
  update: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
};

describe("P2.4 Policy Resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns defaults when no tenant policy exists", async () => {
    vi.mocked(mockSupabase.maybeSingle).mockResolvedValueOnce({ data: null, error: null });
    const policy = await getEffectiveTenantLegalRuntimePolicy(mockSupabase as never, "tenant-1");
    expect(policy.tenantId).toBe("tenant-1");
    expect(policy.reminderEnabled).toBe(true);
    expect(policy.reminderCooldownHours).toBe(1);
    expect(policy.escalationThresholdCritical).toBe(0.5);
    expect(policy.escalationThresholdActionNeeded).toBe(0.75);
    expect(policy.escalationThresholdWatch).toBe(0.9);
    expect(policy.automationEnabled).toBe(false);
    expect(policy.automationPaused).toBe(false);
    expect(policy.isDefault).toBe(true);
  });

  it("returns tenant overrides when policy exists", async () => {
    vi.mocked(mockSupabase.maybeSingle).mockResolvedValueOnce({
      data: {
        tenant_id: "tenant-1",
        reminder_enabled: false,
        reminder_cooldown_hours: 24,
        escalation_threshold_critical: 0.4,
        escalation_threshold_action_needed: 0.7,
        escalation_threshold_watch: 0.85,
        automation_enabled: true,
        automation_paused: true,
      },
      error: null,
    });
    const policy = await getEffectiveTenantLegalRuntimePolicy(mockSupabase as never, "tenant-1");
    expect(policy.reminderEnabled).toBe(false);
    expect(policy.reminderCooldownHours).toBe(24);
    expect(policy.automationEnabled).toBe(true);
    expect(policy.automationPaused).toBe(true);
    expect(policy.isDefault).toBe(false);
  });
});

describe("P2.4 Admin Actions – Validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(mockSupabase.maybeSingle).mockResolvedValue({ data: null, error: null });
  });

  it("updateTenantLegalRuntimePolicyAction rejects invalid cooldown (< 1)", async () => {
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      reminderCooldownHours: 0,
    });
    expect(result).toEqual({ ok: false, error: "invalid_reminder_cooldown" });
  });

  it("updateTenantLegalRuntimePolicyAction rejects invalid cooldown (> 168)", async () => {
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      reminderCooldownHours: 200,
    });
    expect(result).toEqual({ ok: false, error: "invalid_reminder_cooldown" });
  });

  it("updateTenantLegalRuntimePolicyAction rejects invalid escalation threshold", async () => {
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      escalationThresholdCritical: 1.5,
    });
    expect(result).toEqual({ ok: false, error: "invalid_escalation_threshold" });
  });

  it("updateTenantLegalRuntimePolicyAction rejects invalid escalation order (critical >= action_needed)", async () => {
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      escalationThresholdCritical: 0.8,
      escalationThresholdActionNeeded: 0.7,
    });
    expect(result).toEqual({ ok: false, error: "invalid_escalation_order" });
  });

  it("updateTenantLegalRuntimePolicyAction rejects invalid escalation order (action_needed >= watch)", async () => {
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      escalationThresholdActionNeeded: 0.95,
      escalationThresholdWatch: 0.9,
    });
    expect(result).toEqual({ ok: false, error: "invalid_escalation_order" });
  });

  it("updateTenantLegalRuntimePolicyAction returns forbidden when no permission", async () => {
    const { hasPermission } = await import("@/lib/permissions/requirePermission");
    vi.mocked(hasPermission).mockResolvedValueOnce(false);
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      reminderEnabled: false,
    });
    expect(result).toEqual({ ok: false, error: "forbidden" });
  });

  it("updateTenantLegalRuntimePolicyAction inserts new policy when none exists", async () => {
    const result = await updateTenantLegalRuntimePolicyAction("tenant-1", {
      reminderEnabled: true,
      reminderCooldownHours: 2,
    });
    expect(result).toEqual({ ok: true });
    expect(mockSupabase.insert).toHaveBeenCalled();
  });
});

describe("P2.4 triggerReminderRunAction – policy integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns reminder_disabled when policy has reminderEnabled false", async () => {
    vi.mocked(mockSupabase.maybeSingle).mockResolvedValueOnce({
      data: {
        tenant_id: "tenant-1",
        reminder_enabled: false,
        reminder_cooldown_hours: 1,
        escalation_threshold_critical: 0.5,
        escalation_threshold_action_needed: 0.75,
        escalation_threshold_watch: 0.9,
        automation_enabled: false,
        automation_paused: false,
      },
      error: null,
    });
    const result = await triggerReminderRunAction("tenant-1");
    expect(result).toEqual({ ok: false, error: "reminder_disabled" });
  });
});
