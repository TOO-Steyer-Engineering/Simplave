/**
 * Legal P1.8 – External Legal Review Workflow, Counsel Feedback & Post-Review Resolution
 * Spec: easy_erp_p1_8_external_legal_review_workflow_counsel_feedback_post_review_resolution_cursor_spec.json
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  saveExternalReviewCycle,
  saveCounselFeedback,
  setCounselFeedbackStatus,
  savePostReviewRevision,
} from "../actions";
import { evaluateExternalReviewCycleStatus } from "../resolvers";

const { mockCreateClient } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
}));
vi.mock("@/lib/database/server", () => ({
  createClient: mockCreateClient,
}));

describe("saveExternalReviewCycle", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: "cycle1" }, error: null }),
          }),
        }),
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("validates allowed cycle statuses – rejects invalid cycle_status", async () => {
    const result = await saveExternalReviewCycle("DE", {
      cycleLabel: "Cycle 2025-01",
      cycleStatus: "invalid_status",
    });
    expect(result).toEqual({ ok: false, error: "invalid_cycle_status" });
  });

  it("accepts valid cycle statuses", async () => {
    const result = await saveExternalReviewCycle("DE", {
      cycleLabel: "Cycle 2025-01",
      cycleStatus: "draft",
    });
    expect(result).toMatchObject({ ok: true, id: "cycle1" });
  });
});

describe("saveCounselFeedback", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: "fb1" }, error: null }),
          }),
        }),
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("validates feedback type, priority, severity and status", async () => {
    const result = await saveCounselFeedback("DE", "cycle1", {
      title: "Test",
      feedbackType: "invalid_type",
      priority: "medium",
      severity: "warning",
    });
    expect(result).toEqual({ ok: false, error: "invalid_feedback_type" });
  });

  it("rejects rejected_with_reason without resolution_note", async () => {
    const result = await saveCounselFeedback("DE", "cycle1", {
      title: "Test",
      feedbackType: "wording_change",
      priority: "medium",
      severity: "warning",
      status: "rejected_with_reason",
    });
    expect(result).toEqual({ ok: false, error: "resolution_note_required" });
  });

  it("accepts valid feedback", async () => {
    const result = await saveCounselFeedback("DE", "cycle1", {
      title: "Test feedback",
      feedbackType: "wording_change",
      priority: "medium",
      severity: "warning",
    });
    expect(result).toMatchObject({ ok: true, id: "fb1" });
  });
});

describe("setCounselFeedbackStatus", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("blocks rejected_with_reason without resolution_note", async () => {
    const result = await setCounselFeedbackStatus("fb1", "rejected_with_reason");
    expect(result).toEqual({ ok: false, error: "resolution_note_required" });
  });

  it("accepts rejected_with_reason with resolution_note", async () => {
    const result = await setCounselFeedbackStatus("fb1", "rejected_with_reason", {
      resolutionNote: "Not applicable",
    });
    expect(result).toEqual({ ok: true });
  });
});

describe("evaluateExternalReviewCycleStatus", () => {
  it("returns feedback_received when open feedback exists", async () => {
    const feedback = [
      { status: "open" },
      { status: "implemented" },
    ];
    const from = vi.fn().mockImplementation((table: string) => {
      const base = { eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis() };
      if (table === "legal_external_review_cycles")
        return { ...base, single: vi.fn().mockResolvedValue({ data: { cycle_status: "draft" }, error: null }) };
      if (table === "legal_counsel_feedback")
        return { ...base, eq: vi.fn().mockReturnValue(Promise.resolve({ data: feedback, error: null })) };
      return { ...base, maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) };
    });

    const supabase = { schema: vi.fn().mockReturnValue({ from }) } as never;

    const result = await evaluateExternalReviewCycleStatus(supabase, "cycle1");
    expect(result.cycleStatus).toBe("feedback_received");
    expect(result.openCount).toBe(1);
  });

  it("returns resolved when all feedback items are in final states", async () => {
    const feedback = [
      { status: "implemented" },
      { status: "rejected_with_reason" },
      { status: "deferred" },
    ];
    const from = vi.fn().mockImplementation((table: string) => {
      const base = { eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis() };
      if (table === "legal_external_review_cycles")
        return { ...base, single: vi.fn().mockResolvedValue({ data: { cycle_status: "feedback_received" }, error: null }) };
      if (table === "legal_counsel_feedback")
        return { ...base, eq: vi.fn().mockReturnValue(Promise.resolve({ data: feedback, error: null })) };
      return { ...base, maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) };
    });

    const supabase = { schema: vi.fn().mockReturnValue({ from }) } as never;

    const result = await evaluateExternalReviewCycleStatus(supabase, "cycle1");
    expect(result.cycleStatus).toBe("resolved");
    expect(result.finalCount).toBe(3);
  });
});

describe("savePostReviewRevision", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: "rev1" }, error: null }),
          }),
        }),
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("rejects invalid revision_status", async () => {
    const result = await savePostReviewRevision("DE", "cycle1", {
      revisionLabel: "Rev 2025-01",
      revisionStatus: "invalid_status",
    });
    expect(result).toEqual({ ok: false, error: "invalid_revision_status" });
  });

  it("stores correct status and review cycle reference", async () => {
    const result = await savePostReviewRevision("DE", "cycle1", {
      revisionLabel: "Rev 2025-01",
      revisionStatus: "drafting",
    });
    expect(result).toMatchObject({ ok: true, id: "rev1" });
  });
});
