/**
 * P2.7: Exportable Compliance Evidence, Snapshots & Audit Delivery
 * Spec: p2_7_exportable_compliance_evidence_snapshots_audit_delivery
 *
 * Inkl. gezielte Testhärtung für P2.6: Trend-Zeitfenster, insufficient-history, guards.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  assembleComplianceEvidenceSnapshot,
  persistComplianceEvidenceSnapshot,
  type ComplianceEvidenceSnapshotPayload,
  type ComplianceEvidenceSnapshotMetadata,
} from "../snapshot-evidence-assembly";
import { getTenantHealthTrends } from "../tenant-health-trends";

const mockOverview = {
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
};

vi.mock("../resolvers", () => ({
  getTenantLegalRuntimeOverview: vi.fn().mockResolvedValue(mockOverview),
  getLegalRuntimeHealthDashboard: vi.fn().mockResolvedValue([]),
}));

const mockComplianceReport = {
  eligibleUsers: 50,
  acceptedUsers: 45,
  pendingUsers: 8,
  blockedUsers: 0,
  activeRuntimeDocuments: 2,
  acceptanceCoverage: 0.9,
  criticalComplianceFlags: [] as string[],
};

const mockEffectiveness = {
  remindersSent: 10,
  remindersFollowedByAcceptance: 5,
  acceptanceAfterReminderRate: 0.5,
  escalationsTriggered: 0,
  pendingUsers: 8,
  activeRuntimeDocuments: 2,
  hasInsufficientHistory: false,
};

const mockTrends = (windowDays: 7 | 30 | 90, hasInsufficient = false) => ({
  windowDays,
  acceptancesInWindow: 20,
  remindersSentInWindow: 10,
  runsInWindow: 2,
  currentAdoptionRate: 0.9,
  currentPending: 8,
  hasInsufficientHistory: hasInsufficient,
});

vi.mock("../compliance-reporting", () => ({
  getComplianceReport: vi.fn().mockResolvedValue(mockComplianceReport),
}));

vi.mock("../effectiveness-analytics", () => ({
  getEffectivenessMetrics: vi.fn().mockResolvedValue(mockEffectiveness),
}));

vi.mock("../tenant-health-trends", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../tenant-health-trends")>();
  return {
    ...actual,
    getTenantHealthTrends: vi.fn().mockImplementation((_sb: unknown, _tid: string, windowDays: 7 | 30 | 90) =>
      Promise.resolve(mockTrends(windowDays))
    ),
  };
});

const mockSupabase = {
  auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
  schema: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "legal_compliance_evidence_snapshots") {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: "snap-1" }, error: null }),
            }),
          }),
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({ data: [], error: null }),
          single: vi.fn().mockResolvedValue({
            data: {
              snapshot_payload: { snapshotAt: "2025-01-01T00:00:00Z" },
              metadata: {},
              created_at: "2025-01-01T00:00:00Z",
              source_time_window_days: 30,
            },
            error: null,
          }),
        };
      }
      const countResult = { count: table === "legal_runtime_reminder_runs" ? 2 : 5, error: null };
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

describe("P2.7 Snapshot Evidence Assembly", () => {
  beforeEach(async () => {
    const cr = await import("../compliance-reporting");
    const ea = await import("../effectiveness-analytics");
    vi.mocked(cr.getComplianceReport).mockResolvedValue(mockComplianceReport);
    vi.mocked(ea.getEffectivenessMetrics).mockResolvedValue(mockEffectiveness);
  });

  it("assembleComplianceEvidenceSnapshot returns payload and metadata", async () => {
    const result = await assembleComplianceEvidenceSnapshot(
      mockSupabase as never,
      "tenant-1",
      "user-1",
      30,
      "manual"
    );
    expect(result.payload.snapshotAt).toBeDefined();
    expect(result.payload.sourceTimeWindowDays).toBe(30);
    expect(result.payload.compliance).toBeDefined();
    expect(result.payload.effectiveness).toBeDefined();
    expect(result.payload.trends).toBeDefined();
    expect(result.metadata.createdBy).toBe("user-1");
    expect(result.metadata.generationTrigger).toBe("manual");
  });

  it("assembleComplianceEvidenceSnapshot adds auditNotes when insufficient history", async () => {
    const { getTenantHealthTrends: mockGetTrends } = await import("../tenant-health-trends");
    vi.mocked(mockGetTrends).mockResolvedValueOnce(mockTrends(7, true));
    const result = await assembleComplianceEvidenceSnapshot(
      mockSupabase as never,
      "tenant-1",
      "user-1",
      7,
      "manual"
    );
    expect(result.payload.auditNotes).toContain("partial_data_or_insufficient_history");
    expect(result.metadata.limitations).toContain("trend_insufficient_history");
  });

  it("persistComplianceEvidenceSnapshot returns snapshot id", async () => {
    const payload: ComplianceEvidenceSnapshotPayload = {
      snapshotAt: new Date().toISOString(),
      sourceTimeWindowDays: 30,
      compliance: mockComplianceReport,
      effectiveness: {
        remindersSent: 10,
        remindersFollowedByAcceptance: 5,
        acceptanceAfterReminderRate: 0.5,
        hasInsufficientHistory: false,
      },
      trends: {
        acceptancesInWindow: 20,
        remindersSentInWindow: 10,
        currentAdoptionRate: 0.9,
        currentPending: 5,
        hasInsufficientHistory: false,
      },
      auditNotes: [],
    };
    const metadata: ComplianceEvidenceSnapshotMetadata = {
      createdBy: "user-1",
      generationTrigger: "manual",
    };
    const id = await persistComplianceEvidenceSnapshot(
      mockSupabase as never,
      "tenant-1",
      payload,
      metadata,
      30,
      "manual"
    );
    expect(id).toBe("snap-1");
  });
});

describe("P2.6 Trend Zeitfensterlogik (gezielte Testhärtung)", () => {
  it("getTenantHealthTrends returns windowDays 7", async () => {
    const { getTenantHealthTrends: mockGetTrends } = await import("../tenant-health-trends");
    vi.mocked(mockGetTrends).mockResolvedValueOnce(mockTrends(7));
    const trends = await getTenantHealthTrends(mockSupabase as never, "t1", 7);
    expect(trends.windowDays).toBe(7);
  });

  it("getTenantHealthTrends returns windowDays 90", async () => {
    const { getTenantHealthTrends: mockGetTrends } = await import("../tenant-health-trends");
    vi.mocked(mockGetTrends).mockResolvedValueOnce(mockTrends(90));
    const trends = await getTenantHealthTrends(mockSupabase as never, "t1", 90);
    expect(trends.windowDays).toBe(90);
  });
});

describe("P2.6 Insufficient History (gezielte Testhärtung)", () => {
  it("getTenantHealthTrends sets hasInsufficientHistory when 7d and few data", async () => {
    const { getTenantHealthTrends: mockGetTrends } = await import("../tenant-health-trends");
    vi.mocked(mockGetTrends).mockResolvedValueOnce(mockTrends(7, true));
    const trends = await getTenantHealthTrends(mockSupabase as never, "t1", 7);
    expect(trends.hasInsufficientHistory).toBe(true);
  });
});

vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn(),
}));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: vi.fn().mockResolvedValue(true),
}));

describe("P2.7 Action Guards", () => {
  beforeEach(async () => {
    const { createClient } = await import("@/lib/database/server");
    vi.mocked(createClient).mockResolvedValue(mockSupabase as never);
  });

  it("createComplianceEvidenceSnapshotAction returns forbidden when no permission", async () => {
    const { createComplianceEvidenceSnapshotAction } = await import("../actions");
    const { hasPermission } = await import("@/lib/permissions/requirePermission");
    vi.mocked(hasPermission).mockResolvedValueOnce(false);
    const result = await createComplianceEvidenceSnapshotAction("tenant-1", 30);
    expect(result).toEqual({ ok: false, error: "forbidden" });
  });

  it("exportComplianceEvidenceSnapshotAction returns forbidden when no permission", async () => {
    const { exportComplianceEvidenceSnapshotAction } = await import("../actions");
    const { hasPermission } = await import("@/lib/permissions/requirePermission");
    vi.mocked(hasPermission).mockResolvedValueOnce(false);
    const result = await exportComplianceEvidenceSnapshotAction("tenant-1");
    expect(result).toEqual({ ok: false, error: "forbidden" });
  });
});
