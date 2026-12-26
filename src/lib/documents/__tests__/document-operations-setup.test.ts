/**
 * OPS_OPTIONAL_SETUP_03: Tests for package recommendation, setup-step derivation,
 * blocker detection, readiness summaries, and view-model mapping.
 */

import {
  recommendOperationalStarterPackages,
  buildTenantSetupSteps,
  summarizeSetupReadiness,
  detectSetupBlockers,
  computeSetupBadge,
  checkPackageCompatibility,
} from "../document-operations-setup-engine";
import { mapToSetupCard } from "../document-operations-setup-view-model";
import type { OperationStarterPackage, SetupStep } from "../document-operations-setup-types";

describe("document-operations-setup-engine", () => {
  const pkg: OperationStarterPackage = {
    id: "p1",
    code: "min",
    name: "Minimal",
    track: "minimal",
    baselineIds: ["b1"],
    benchmarkProfileIds: [],
    certificationGoalIds: [],
  };

  describe("recommendOperationalStarterPackages", () => {
    it("returns recommendations with match score", () => {
      const recs = recommendOperationalStarterPackages([pkg], { adoptionProgress: 10 });
      expect(recs).toHaveLength(1);
      expect(recs[0]!.matchScore).toBeGreaterThanOrEqual(0);
    });
  });

  describe("buildTenantSetupSteps", () => {
    it("sorts by order", () => {
      const steps = buildTenantSetupSteps([
        { id: "s2", stepKey: "b", state: "not_started", order: 2, dependsOn: [] },
        { id: "s1", stepKey: "a", state: "not_started", order: 1, dependsOn: [] },
      ]);
      expect(steps[0]!.stepKey).toBe("a");
    });
  });

  describe("summarizeSetupReadiness", () => {
    it("counts completed", () => {
      const steps: SetupStep[] = [
        { id: "s1", stepKey: "a", state: "completed", order: 1, dependsOn: [] },
        { id: "s2", stepKey: "b", state: "not_started", order: 2, dependsOn: ["s1"] },
      ];
      const r = summarizeSetupReadiness(steps);
      expect(r.completedCount).toBe(1);
      expect(r.totalCount).toBe(2);
    });
  });

  describe("detectSetupBlockers", () => {
    it("returns blocked steps when depends-on not completed", () => {
      const steps: SetupStep[] = [
        { id: "s1", stepKey: "a", state: "not_started", order: 1, dependsOn: [] },
        { id: "s2", stepKey: "b", state: "not_started", order: 2, dependsOn: ["s1"] },
      ];
      const blockers = detectSetupBlockers(steps);
      expect(blockers).toContain("b");
    });
  });

  describe("computeSetupBadge", () => {
    it("returns not_started when 0 completed", () => {
      expect(computeSetupBadge({ completedCount: 0, totalCount: 0 })).toBe("not_started");
    });
    it("returns ready when all completed", () => {
      expect(computeSetupBadge({ completedCount: 2, totalCount: 2 })).toBe("ready");
    });
  });

  describe("checkPackageCompatibility", () => {
    it("returns compatible when all baselines exist", () => {
      const findings = checkPackageCompatibility(pkg, ["b1"]);
      expect(findings[0]!.findingType).toBe("compatible");
    });
  });

  describe("mapToSetupCard", () => {
    it("maps steps to setup card", () => {
      const steps: SetupStep[] = [
        { id: "s1", stepKey: "a", state: "completed", order: 1, dependsOn: [] },
      ];
      const card = mapToSetupCard(steps);
      expect(card.badge).toBe("ready");
    });
  });
});
