import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeEscalationSeverity } from "../escalation";
import {
  getNextReminderStage,
  wasReminderSent,
} from "../reminder-engine";
import { triggerReminderRunAction } from "../actions";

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
  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
};

describe("P2.3 Escalation", () => {
  it("computeEscalationSeverity returns healthy when adoption high and no pending", () => {
    const result = computeEscalationSeverity({
      eligibleUsers: 100,
      pendingTerms: 0,
      pendingPrivacy: 0,
      adoptionRateTerms: 0.95,
      adoptionRatePrivacy: 0.95,
      healthWarningsCount: 0,
      remindedUsersCount: 0,
    });
    expect(result).toBe("healthy");
  });

  it("computeEscalationSeverity returns critical when adoption low", () => {
    const result = computeEscalationSeverity({
      eligibleUsers: 100,
      pendingTerms: 60,
      pendingPrivacy: 60,
      adoptionRateTerms: 0.4,
      adoptionRatePrivacy: 0.4,
      healthWarningsCount: 0,
      remindedUsersCount: 0,
    });
    expect(result).toBe("critical");
  });

  it("computeEscalationSeverity returns critical when health warnings", () => {
    const result = computeEscalationSeverity({
      eligibleUsers: 100,
      pendingTerms: 0,
      pendingPrivacy: 0,
      adoptionRateTerms: 1,
      adoptionRatePrivacy: 1,
      healthWarningsCount: 1,
      remindedUsersCount: 0,
    });
    expect(result).toBe("critical");
  });
});

describe("P2.3 Reminder Engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getNextReminderStage returns first when no reminders sent", async () => {
    const thenable = Promise.resolve({ data: [] as { reminder_stage: string }[], error: null });
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnValue(thenable),
    };
    vi.mocked(mockSupabase.schema).mockReturnValue({
      from: vi.fn().mockReturnValue(mockChain),
    } as never);
    const stage = await getNextReminderStage(
      mockSupabase as never,
      "tenant-1",
      "version-1",
      "user-1"
    );
    expect(stage).toBe("first");
  });

  it("wasReminderSent returns false when no record", async () => {
    const thenable = Promise.resolve({ data: [], error: null });
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnValue(thenable),
    };
    vi.mocked(mockSupabase.schema).mockReturnValue({
      from: vi.fn().mockReturnValue(mockChain),
    } as never);
    const result = await wasReminderSent(
      mockSupabase as never,
      "tenant-1",
      "version-1",
      "user-1",
      "first"
    );
    expect(result).toBe(false);
  });
});

describe("P2.3 Admin Controls", () => {
  it("triggerReminderRunAction returns forbidden when no permission", async () => {
    const { hasPermission } = await import("@/lib/permissions/requirePermission");
    vi.mocked(hasPermission).mockResolvedValueOnce(false);
    const result = await triggerReminderRunAction("tenant-1");
    expect(result).toEqual({ ok: false, error: "forbidden" });
  });
});
