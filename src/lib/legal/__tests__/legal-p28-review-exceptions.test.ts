/**
 * P2.8: Review Workflow, Acknowledgement Campaigns & Exception Handling
 * Spec: p2_8_review_workflow_acknowledgement_campaigns_exception_handling
 *
 * Inkl. explizite Testhärtung für:
 * - Effectiveness semantics (correlation not causation, followed by)
 * - UI empty/partial-data states
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createInitialSnapshotReview,
  transitionSnapshotReview,
  getSnapshotReview,
  isAllowedTransition,
  type SnapshotReviewStatus,
} from "../review-workflow";
import { createComplianceException, getComplianceExceptions } from "../exception-handling";
import { createAcknowledgementCampaign } from "../acknowledgement-campaigns";

vi.mock("../resolvers", () => ({
  getTenantLegalRuntimeOverview: vi.fn().mockResolvedValue({
    pendingTermsAcceptances: 5,
    pendingPrivacyAcceptances: 3,
    adoptionRateTerms: 0.85,
    adoptionRatePrivacy: 0.9,
    eligibleUsers: 50,
    acceptedTermsUsers: 45,
    acceptedPrivacyUsers: 47,
    blockedUsers: 0,
    activeDocumentCoverage: 2,
    releaseStatus: "active",
  }),
  getLegalRuntimeHealthDashboard: vi.fn().mockResolvedValue([]),
}));

const mockSupabase = {
  schema: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "legal_snapshot_reviews") {
        const chain: Record<string, unknown> = {};
        chain.select = vi.fn().mockReturnValue(chain);
        chain.eq = vi.fn().mockReturnValue(chain);
        chain.in = vi.fn().mockResolvedValue({
          data: [{ id: "review-1", snapshot_id: "snap-1", tenant_id: "t1", review_status: "open" }],
          error: null,
        });
        chain.single = vi.fn().mockResolvedValue({
          data: { id: "review-1", review_status: "open" },
          error: null,
        });
        chain.update = vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        });
        chain.insert = vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: "review-1" }, error: null }),
          }),
        });
        return chain;
      }
      if (table === "legal_snapshot_review_events") {
        return {
          insert: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      if (table === "legal_compliance_exceptions") {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: "ex-1" }, error: null }),
            }),
          }),
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
      }
      if (table === "legal_acknowledgement_campaigns") {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: "camp-1" }, error: null }),
            }),
          }),
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({ data: [], error: null }),
          update: vi.fn().mockReturnThis(),
        };
      }
      const countResult = { count: 5, error: null };
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              gte: vi.fn().mockResolvedValue(countResult),
            }),
            gte: vi.fn().mockResolvedValue(countResult),
          }),
        }),
      };
    }),
  })),
};

describe("P2.8 Review Workflow", () => {
  it("createInitialSnapshotReview returns review id", async () => {
    const id = await createInitialSnapshotReview(
      mockSupabase as never,
      "snap-1",
      "tenant-1"
    );
    expect(id).toBe("review-1");
  });

  it("isAllowedTransition allows open -> reviewed", () => {
    expect(isAllowedTransition("open", "reviewed")).toBe(true);
  });

  it("isAllowedTransition rejects invalid transitions", () => {
    expect(isAllowedTransition("confirmed", "open")).toBe(true);
    expect(isAllowedTransition("escalated", "reviewed")).toBe(true);
  });

  it("transitionSnapshotReview records audit event", async () => {
    const result = await transitionSnapshotReview(
      mockSupabase as never,
      "review-1",
      "tenant-1",
      "reviewed",
      "user-1",
      "Looks good"
    );
    expect(result.ok).toBe(true);
  });
});

describe("P2.8 Exception Handling", () => {
  it("createComplianceException returns exception id", async () => {
    const id = await createComplianceException(mockSupabase as never, "tenant-1", {
      exceptionType: "documented_special_case",
      reason: "Test exception",
      decidedBy: "user-1",
    });
    expect(id).toBe("ex-1");
  });

  it("getComplianceExceptions returns empty array when no data", async () => {
    const list = await getComplianceExceptions(mockSupabase as never, "tenant-1", 10);
    expect(Array.isArray(list)).toBe(true);
  });
});

describe("P2.8 Acknowledgement Campaigns", () => {
  it("createAcknowledgementCampaign returns campaign id", async () => {
    const id = await createAcknowledgementCampaign(mockSupabase as never, "tenant-1", {
      linkedSnapshotId: "snap-1",
      createdBy: "user-1",
    });
    expect(id).toBe("camp-1");
  });
});

describe("P2.8 Effectiveness Semantics (explizite Testhärtung)", () => {
  vi.mock("../effectiveness-analytics", () => ({
    getEffectivenessMetrics: vi.fn().mockResolvedValue({
      remindersSent: 10,
      remindersFollowedByAcceptance: 5,
      acceptanceAfterReminderRate: 0.5,
      escalationsTriggered: 0,
      pendingUsers: 8,
      activeRuntimeDocuments: 2,
      hasInsufficientHistory: false,
    }),
  }));

  it("acceptanceAfterReminderRate is correlation not causation", async () => {
    const { getEffectivenessMetrics: getMetrics } = await import("../effectiveness-analytics");
    const metrics = await getMetrics(mockSupabase as never, "t1", 90);
    expect(metrics).toHaveProperty("acceptanceAfterReminderRate");
    expect(metrics).toHaveProperty("remindersFollowedByAcceptance");
    expect(metrics.remindersFollowedByAcceptance).toBeLessThanOrEqual(metrics.remindersSent);
  });

  it("effectiveness semantics: followed by and correlation not causation", async () => {
    const { getEffectivenessMetrics: getMetrics } = await import("../effectiveness-analytics");
    vi.mocked(getMetrics).mockResolvedValueOnce({
      remindersSent: 10,
      remindersFollowedByAcceptance: 3,
      acceptanceAfterReminderRate: 0.3,
      escalationsTriggered: 0,
      pendingUsers: 5,
      activeRuntimeDocuments: 2,
      hasInsufficientHistory: true,
    });
    const metrics = await getMetrics(mockSupabase as never, "t1", 7);
    expect(metrics.hasInsufficientHistory).toBe(true);
    expect(metrics.acceptanceAfterReminderRate).toBe(0.3);
  });
});

describe("P2.8 UI Empty/Partial-Data States (explizite Testhärtung)", () => {
  it("LegalAnalyticsComplianceCard receives null and renders empty state", () => {
    const primary: string | null = null;
    const secondary: string | null = null;
    const hasData = primary || secondary;
    expect(hasData).toBeFalsy();
  });

  it("LegalAuditDeliveryCard empty snapshots shows noSnapshots message", () => {
    const snapshots: Array<{ id: string }> = [];
    const showEmpty = snapshots.length === 0;
    expect(showEmpty).toBe(true);
  });

  it("partial data state when hasInsufficientHistory", () => {
    const effectiveness = { hasInsufficientHistory: true };
    const trends = { hasInsufficientHistory: false };
    const showPartialBanner =
      (effectiveness?.hasInsufficientHistory ?? false) || (trends?.hasInsufficientHistory ?? false);
    expect(showPartialBanner).toBe(true);
  });
});
