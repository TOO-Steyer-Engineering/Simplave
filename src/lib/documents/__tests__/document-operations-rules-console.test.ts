import { describe, it, expect } from "vitest";
import {
  normalizeOperationalRules,
  groupRulesByDomain,
  detectRuleConflicts,
  detectShadowedRules,
  buildRulesConsoleSummary,
} from "../document-operations-rules-console";
import { mapRuleToListRow, mapToDomainSummary, buildIntegrityBadge } from "../document-operations-rules-console-view-model";
import type { RuleDomain } from "../document-operations-rules-console-types";

describe("document-operations-rules-console", () => {
  const raw = [
    { id: "r1", domain: "orchestration" as RuleDomain, code: "orch-1", name: "Policy 1", status: "active", priority: 1, updatedAt: "2026-01-01T00:00:00Z" },
    { id: "r2", domain: "communication" as RuleDomain, code: "comm-1", name: "Comm Rule", status: "active", updatedAt: "2026-01-01T00:00:00Z" },
  ];

  describe("normalizeOperationalRules", () => {
    it("normalizes raw rules to summary format", () => {
      const out = normalizeOperationalRules(raw);
      expect(out).toHaveLength(2);
      expect(out[0]!.domain).toBe("orchestration");
      expect(out[0]!.effectiveScope).toBe("orch-1");
    });
  });

  describe("groupRulesByDomain", () => {
    it("groups rules by domain", () => {
      const rules = normalizeOperationalRules(raw);
      const grouped = groupRulesByDomain(rules);
      expect(grouped.orchestration).toHaveLength(1);
      expect(grouped.communication).toHaveLength(1);
    });
  });

  describe("detectRuleConflicts", () => {
    it("returns empty when no conflicts", () => {
      const rules = normalizeOperationalRules(raw);
      const out = detectRuleConflicts(rules);
      expect(out).toHaveLength(0);
    });
  });

  describe("detectShadowedRules", () => {
    it("returns empty when no shadowed rules", () => {
      const rules = normalizeOperationalRules(raw);
      const out = detectShadowedRules(rules);
      expect(out).toHaveLength(0);
    });
  });

  describe("buildRulesConsoleSummary", () => {
    it("builds summary with counts", () => {
      const rules = normalizeOperationalRules(raw);
      const summary = buildRulesConsoleSummary(rules, []);
      expect(summary.totalRules).toBe(2);
      expect(summary.activeCount).toBe(2);
      expect(summary.issueCount).toBe(0);
    });
  });
});

describe("document-operations-rules-console-view-model", () => {
  it("maps rule to list row", () => {
    const rule = { id: "r1", domain: "orchestration" as RuleDomain, code: "c1", name: "N1", status: "active", triggerSource: "manual", effectiveScope: "s1", priority: 1, updatedAt: "2026-01-01" };
    const out = mapRuleToListRow(rule);
    expect(out.id).toBe("r1");
    expect(out.domain).toBe("orchestration");
  });

  it("builds integrity badge", () => {
    const summary = { totalRules: 5, byDomain: {} as Record<RuleDomain, number>, activeCount: 4, archivedCount: 1, issueCount: 2 };
    const out = buildIntegrityBadge(summary);
    expect(out.status).toBe("warning");
    expect(out.issueCount).toBe(2);
  });
});
