import { describe, expect, it } from "vitest";
import {
  deriveFinanceSteeringOrgPresetGovernanceState,
  FINANCE_STEERING_GOVERNANCE_RARE_USE_DAYS,
} from "../finance-steering-org-preset-governance";

describe("finance-steering-org-preset-governance (A8)", () => {
  const now = Date.parse("2026-06-01T12:00:00.000Z");

  it("archived wins over archive candidate and recommended", () => {
    expect(
      deriveFinanceSteeringOrgPresetGovernanceState({
        isArchived: true,
        isRecommended: true,
        isArchiveCandidate: true,
        usageApplyCount: 3,
        usageLastAppliedAt: "2026-01-01T00:00:00.000Z",
        createdAtIso: "2025-01-01T00:00:00.000Z",
        nowMs: now,
      })
    ).toBe("archived");
  });

  it("archive_candidate before recommended-derived states", () => {
    expect(
      deriveFinanceSteeringOrgPresetGovernanceState({
        isArchived: false,
        isRecommended: true,
        isArchiveCandidate: true,
        usageApplyCount: 0,
        usageLastAppliedAt: null,
        createdAtIso: "2026-01-01T00:00:00.000Z",
        nowMs: now,
      })
    ).toBe("archive_candidate");
  });

  it("recommended_active when recommended and at least one apply", () => {
    expect(
      deriveFinanceSteeringOrgPresetGovernanceState({
        isArchived: false,
        isRecommended: true,
        isArchiveCandidate: false,
        usageApplyCount: 1,
        usageLastAppliedAt: null,
        createdAtIso: "2026-01-01T00:00:00.000Z",
        nowMs: now,
      })
    ).toBe("recommended_active");
  });

  it("recommended_unused when recommended and zero applies", () => {
    expect(
      deriveFinanceSteeringOrgPresetGovernanceState({
        isArchived: false,
        isRecommended: true,
        isArchiveCandidate: false,
        usageApplyCount: 0,
        usageLastAppliedAt: null,
        createdAtIso: "2026-01-01T00:00:00.000Z",
        nowMs: now,
      })
    ).toBe("recommended_unused");
  });

  it("rarely_used_hint when old, never applied, not recommended", () => {
    const created = new Date(now - (FINANCE_STEERING_GOVERNANCE_RARE_USE_DAYS + 1) * 24 * 60 * 60 * 1000).toISOString();
    expect(
      deriveFinanceSteeringOrgPresetGovernanceState({
        isArchived: false,
        isRecommended: false,
        isArchiveCandidate: false,
        usageApplyCount: 0,
        usageLastAppliedAt: null,
        createdAtIso: created,
        nowMs: now,
      })
    ).toBe("rarely_used_hint");
  });

  it("active otherwise", () => {
    expect(
      deriveFinanceSteeringOrgPresetGovernanceState({
        isArchived: false,
        isRecommended: false,
        isArchiveCandidate: false,
        usageApplyCount: 0,
        usageLastAppliedAt: null,
        createdAtIso: "2026-05-01T00:00:00.000Z",
        nowMs: now,
      })
    ).toBe("active");
  });
});
