/**
 * OPS_LATER_HARDENING_01: Tests for hardened flows, degraded states,
 * duplicate-protection behavior, and production readiness.
 */

import { describe, it, expect } from "vitest";
import {
  summarizeRuntimeSafety,
  detectIdempotencyRisk,
  buildFallbackGuidance,
  classifyOperationalWriteRisk,
  summarizeProductionReadiness,
} from "../document-operations-hardening";
import {
  mapToReadinessCard,
  mapToDegradedNotices,
  mapToHardeningSummary,
} from "../document-operations-hardening-view-model";
import type { HardeningFinding, FallbackState, ProductionReadinessCheck } from "../document-operations-hardening-types";

function makeFinding(partial: Partial<HardeningFinding> = {}): HardeningFinding {
  return {
    workflowKey: "test",
    riskClass: "medium",
    writeFrequency: "medium",
    userImpact: "medium",
    idempotencyReviewed: false,
    retryProtected: false,
    duplicateDetection: false,
    timeoutHandling: false,
    degradedModeGuidance: false,
    ...partial,
  };
}

describe("document-operations-hardening", () => {
  describe("summarizeRuntimeSafety", () => {
    it("counts critical and high risk findings", () => {
      const findings = [
        makeFinding({ workflowKey: "a", riskClass: "critical" }),
        makeFinding({ workflowKey: "b", riskClass: "high" }),
      ];
      const s = summarizeRuntimeSafety(findings);
      expect(s.criticalCount).toBe(1);
      expect(s.highCount).toBe(1);
    });

    it("identifies idempotency gaps for critical/high", () => {
      const findings = [
        makeFinding({ workflowKey: "x", riskClass: "critical", idempotencyReviewed: false }),
      ];
      const s = summarizeRuntimeSafety(findings);
      expect(s.gaps.some((g) => g.includes("idempotency"))).toBe(true);
    });

    it("identifies retry protection gaps for high write frequency", () => {
      const findings = [
        makeFinding({ workflowKey: "y", writeFrequency: "high", retryProtected: false }),
      ];
      const s = summarizeRuntimeSafety(findings);
      expect(s.gaps.some((g) => g.includes("retry"))).toBe(true);
    });

    it("identifies degraded-mode guidance gaps for critical", () => {
      const findings = [
        makeFinding({ workflowKey: "z", riskClass: "critical", degradedModeGuidance: false }),
      ];
      const s = summarizeRuntimeSafety(findings);
      expect(s.gaps.some((g) => g.includes("degraded-mode"))).toBe(true);
    });
  });

  describe("detectIdempotencyRisk", () => {
    it("returns high-write un-reviewed critical/high findings", () => {
      const findings = [
        makeFinding({ workflowKey: "a", writeFrequency: "high", riskClass: "critical", idempotencyReviewed: false }),
        makeFinding({ workflowKey: "b", writeFrequency: "low", riskClass: "critical", idempotencyReviewed: false }),
      ];
      const out = detectIdempotencyRisk(findings);
      expect(out).toHaveLength(1);
      expect(out[0]!.workflowKey).toBe("a");
    });
  });

  describe("buildFallbackGuidance", () => {
    it("filters by workflowKey when provided", () => {
      const fallbacks: FallbackState[] = [
        { workflowKey: "a", degradedCondition: "x", fallbackBehavior: "y", userVisible: true },
        { workflowKey: "b", degradedCondition: "x", fallbackBehavior: "y", userVisible: true },
      ];
      const out = buildFallbackGuidance(fallbacks, "a");
      expect(out).toHaveLength(1);
      expect(out[0]!.workflowKey).toBe("a");
    });

    it("returns only user-visible fallbacks", () => {
      const fallbacks: FallbackState[] = [
        { workflowKey: "a", degradedCondition: "x", fallbackBehavior: "y", userVisible: true },
        { workflowKey: "a", degradedCondition: "z", fallbackBehavior: "w", userVisible: false },
      ];
      const out = buildFallbackGuidance(fallbacks, "a");
      expect(out).toHaveLength(1);
    });
  });

  describe("classifyOperationalWriteRisk", () => {
    it("returns critical for high frequency and high impact", () => {
      expect(classifyOperationalWriteRisk("high", "high")).toBe("critical");
    });
    it("returns high for high frequency or high impact", () => {
      expect(classifyOperationalWriteRisk("high", "low")).toBe("high");
      expect(classifyOperationalWriteRisk("low", "high")).toBe("high");
    });
    it("returns low for low frequency and low impact", () => {
      expect(classifyOperationalWriteRisk("low", "low")).toBe("low");
    });
  });

  describe("summarizeProductionReadiness", () => {
    it("counts pass, fail, unknown", () => {
      const checks: ProductionReadinessCheck[] = [
        { id: "c1", area: "a", description: "d", required: true, status: "pass" },
        { id: "c2", area: "a", description: "d", required: true, status: "fail" },
        { id: "c3", area: "a", description: "d", required: false, status: "unknown" },
      ];
      const s = summarizeProductionReadiness(checks);
      expect(s.passCount).toBe(1);
      expect(s.failCount).toBe(1);
      expect(s.unknownCount).toBe(1);
      expect(s.requiredFailures).toContain("c2");
    });
  });

  describe("view-model mapping", () => {
    it("mapToReadinessCard includes gap count", () => {
      const findings = [
        makeFinding({ riskClass: "critical", idempotencyReviewed: false }),
      ];
      const card = mapToReadinessCard(findings);
      expect(card.gapCount).toBeGreaterThan(0);
    });

    it("mapToDegradedNotices maps fallbacks", () => {
      const fallbacks: FallbackState[] = [
        { workflowKey: "w", degradedCondition: "db down", fallbackBehavior: "show message", userVisible: true },
      ];
      const notices = mapToDegradedNotices(fallbacks);
      expect(notices).toHaveLength(1);
      expect(notices[0]!.condition).toBe("db down");
    });

    it("mapToHardeningSummary combines readiness, notices, failures", () => {
      const findings = [makeFinding()];
      const fallbacks: FallbackState[] = [];
      const checks: ProductionReadinessCheck[] = [
        { id: "c1", area: "a", description: "d", required: true, status: "fail" },
      ];
      const summary = mapToHardeningSummary(findings, fallbacks, checks);
      expect(summary.requiredFailures).toContain("c1");
      expect(summary.degradedNotices).toHaveLength(0);
    });
  });
});
