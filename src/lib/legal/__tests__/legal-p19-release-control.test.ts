/**
 * Legal P1.9 – Legal Review Closure, Decision Logging & Production Release Control
 * Spec: easy_erp_p1_9_legal_review_closure_decision_logging_production_release_control_cursor_spec.json
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../resolvers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../resolvers")>();
  return {
    ...actual,
    evaluateLegalReleaseStatus: vi.fn().mockResolvedValue({
      jurisdictionCode: "DE",
      releaseStatus: "not_releasable",
      requiredDocsPublished: false,
      internalQAPassed: false,
      counselClosureSatisfied: false,
      blockingResidualRisksCount: 1,
      acceptedResidualRisksCount: 0,
      latestReleaseSnapshotId: null,
    }),
  };
});

import {
  saveLegalDecisionLogEntry,
  saveCounselReviewClosure,
  saveReleaseRiskAcceptance,
  createLegalReleaseSnapshot,
  setLegalReleaseStatus,
} from "../actions";

const { mockCreateClient } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
}));
vi.mock("@/lib/database/server", () => ({
  createClient: mockCreateClient,
}));

describe("saveLegalDecisionLogEntry", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: "dec1" }, error: null }),
          }),
        }),
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("validates allowed decision statuses – rejects invalid decision_status", async () => {
    const result = await saveLegalDecisionLogEntry("DE", {
      decisionType: "feedback_resolution",
      decisionStatus: "invalid_status",
      decisionTitle: "Test",
    });
    expect(result).toEqual({ ok: false, error: "invalid_decision_status" });
  });

  it("accepts valid decision", async () => {
    const result = await saveLegalDecisionLogEntry("DE", {
      decisionType: "feedback_resolution",
      decisionStatus: "draft",
      decisionTitle: "Test decision",
    });
    expect(result).toMatchObject({ ok: true, id: "dec1" });
  });
});

describe("saveCounselReviewClosure", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "legal_counsel_review_closure") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: "cl1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "legal_external_review_cycles") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { cycle_status: "draft" }, error: null }),
          };
        }
        if (table === "legal_counsel_feedback") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({ data: [], error: null }),
          };
        }
        return {};
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("blocks closed when review cycle is not resolved", async () => {
    const from = vi.fn().mockImplementation((table: string) => {
      if (table === "legal_counsel_review_closure") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: "cl1" }, error: null }),
          update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        };
      }
      if (table === "legal_external_review_cycles") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: { cycle_status: "feedback_received" }, error: null }),
        };
      }
      if (table === "legal_counsel_feedback") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnValue({ data: [{ status: "open" }], error: null }),
        };
      }
      return {};
    });
    mockCreateClient.mockResolvedValue({ ...mockSupabase, schema: vi.fn().mockReturnValue({ from }) });

    const result = await saveCounselReviewClosure("DE", "cycle1", {
      id: "cl1",
      closureStatus: "closed",
    });
    expect(result).toEqual({ ok: false, error: "review_cycle_not_resolved" });
  });
});

describe("saveReleaseRiskAcceptance", () => {
  const mockSupabase = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    schema: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: "acc1" }, error: null }),
          }),
        }),
      }),
    }),
  };

  beforeEach(() => {
    mockCreateClient.mockResolvedValue(mockSupabase);
  });

  it("validates acceptance statuses", async () => {
    const result = await saveReleaseRiskAcceptance("DE", "risk1", {
      acceptanceStatus: "invalid_status",
    });
    expect(result).toEqual({ ok: false, error: "invalid_acceptance_status" });
  });
});

describe("createLegalReleaseSnapshot", () => {
  it("rejects jurisdictions that are not releasable", async () => {
    const mockSupabase = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
      schema: vi.fn().mockReturnValue({ from: vi.fn().mockReturnValue({}) }),
    };
    mockCreateClient.mockResolvedValue(mockSupabase);

    const result = await createLegalReleaseSnapshot("DE", "Release 2025-01");
    expect(result).toEqual({ ok: false, error: "jurisdiction_not_releasable" });
  });
});
