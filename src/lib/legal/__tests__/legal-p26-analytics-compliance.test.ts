/**
 * P2.6: Effectiveness Analytics, Tenant Health Trends & Compliance Reporting
 * Spec: p2_6_effectiveness_analytics_tenant_health_trends_compliance_reporting
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { getComplianceReport } from "../compliance-reporting";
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

const mockSupabase = {} as never;

describe("P2.6 Compliance Reporting", () => {
  beforeEach(async () => {
    const { getTenantLegalRuntimeOverview } = await import("../resolvers");
    vi.mocked(getTenantLegalRuntimeOverview).mockResolvedValue(mockOverview as never);
  });

  it("getComplianceReport returns compliance metrics from overview", async () => {
    const report = await getComplianceReport(mockSupabase, "t1");
    expect(report).toMatchObject({
      eligibleUsers: 50,
      acceptedUsers: 45,
      pendingUsers: 8,
      blockedUsers: 0,
      activeRuntimeDocuments: 2,
    });
    expect(report.acceptanceCoverage).toBeGreaterThanOrEqual(0);
    expect(report.acceptanceCoverage).toBeLessThanOrEqual(1);
    expect(Array.isArray(report.criticalComplianceFlags)).toBe(true);
  });

  it("getComplianceReport sets criticalComplianceFlags when no active documents", async () => {
    const { getTenantLegalRuntimeOverview } = await import("../resolvers");
    vi.mocked(getTenantLegalRuntimeOverview).mockResolvedValueOnce({
      ...mockOverview,
      activeDocumentCoverage: 0,
      releaseStatus: "active",
    } as never);
    const report = await getComplianceReport(mockSupabase, "t1");
    expect(report.criticalComplianceFlags).toContain("no_active_runtime_documents");
  });
});
