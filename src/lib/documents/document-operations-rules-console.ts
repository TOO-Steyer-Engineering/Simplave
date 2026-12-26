/**
 * P43j: Pure helpers for rule normalization, grouping, conflict detection, shadowed rules, inactive dependencies, and console summary.
 */

import type {
  RuleDomain,
  NormalizedRuleSummary,
  IntegrityFinding,
  ConflictClass,
  RulesConsoleSummary,
} from "./document-operations-rules-console-types";

export function normalizeOperationalRules(
  raw: Array<{ id: string; domain: RuleDomain; code: string; name: string; status: string; triggerSource?: string; scope?: string; priority?: number; updatedAt: string }>
): NormalizedRuleSummary[] {
  return raw.map((r) => ({
    id: r.id,
    domain: r.domain,
    code: r.code,
    name: r.name,
    status: r.status,
    triggerSource: r.triggerSource ?? "manual",
    effectiveScope: r.scope ?? r.code,
    priority: r.priority ?? null,
    updatedAt: r.updatedAt,
  }));
}

export function groupRulesByDomain(rules: NormalizedRuleSummary[]): Record<RuleDomain, NormalizedRuleSummary[]> {
  const domains: RuleDomain[] = ["orchestration", "governance", "communication", "predictive", "assist", "scenarios"];
  const out = {} as Record<RuleDomain, NormalizedRuleSummary[]>;
  for (const d of domains) out[d] = [];
  for (const r of rules) {
    if (out[r.domain]) out[r.domain].push(r);
  }
  return out;
}

export function detectRuleConflicts(rules: NormalizedRuleSummary[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  const byScope = new Map<string, NormalizedRuleSummary[]>();
  for (const r of rules.filter((x) => x.status === "active")) {
    const key = `${r.domain}:${r.effectiveScope}`;
    const existing = byScope.get(key) ?? [];
    existing.push(r);
    byScope.set(key, existing);
  }
  for (const [scope, arr] of byScope) {
    if (arr.length > 1 && arr.some((a) => a.priority != null) && arr.some((b) => b.priority != null)) {
      const priorities = arr.map((x) => x.priority!).filter((p) => p != null);
      const unique = new Set(priorities);
      if (unique.size < priorities.length) {
        findings.push({
          ruleId: arr[0]!.id,
          domain: arr[0]!.domain,
          conflictClass: "mutually_exclusive_priority",
          message: `Duplicate scope ${scope} with conflicting priorities`,
          severity: "warning",
          remediationHint: "Resolve priority ordering or archive redundant rules",
        });
      }
    }
    if (arr.length > 1 && !arr.some((a) => a.priority != null)) {
      findings.push({
        ruleId: arr[0]!.id,
        domain: arr[0]!.domain,
        conflictClass: "duplicate_scope",
        message: `Multiple rules share scope ${scope}`,
        severity: "warning",
        remediationHint: "Consolidate or differentiate scopes",
      });
    }
  }
  return findings;
}

export function detectShadowedRules(rules: NormalizedRuleSummary[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  const active = rules.filter((r) => r.status === "active");
  for (const r of active) {
    const overlapping = active.filter(
      (o) => o.id !== r.id && o.domain === r.domain && o.effectiveScope === r.effectiveScope && (o.priority ?? 0) > (r.priority ?? 0)
    );
    if (overlapping.length > 0) {
      findings.push({
        ruleId: r.id,
        domain: r.domain,
        conflictClass: "shadowed_rule",
        message: `Rule ${r.code} may be shadowed by higher-priority rules`,
        severity: "warning",
        remediationHint: "Review priority or archive if redundant",
      });
    }
  }
  return findings;
}

export function detectInactiveDependencies(rules: NormalizedRuleSummary[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  const activeCodes = new Set(rules.filter((r) => r.status === "active").map((r) => r.code));
  for (const r of rules.filter((r) => r.status === "active")) {
    const refs = (r as unknown as { dependsOn?: string[] }).dependsOn;
    if (Array.isArray(refs)) {
      for (const ref of refs) {
        if (!activeCodes.has(ref)) {
          findings.push({
            ruleId: r.id,
            domain: r.domain,
            conflictClass: "disabled_dependency",
            message: `Rule ${r.code} references inactive dependency ${ref}`,
            severity: "error",
            remediationHint: "Activate dependency or remove reference",
          });
        }
      }
    }
  }
  return findings;
}

export function buildRulesConsoleSummary(
  rules: NormalizedRuleSummary[],
  findings: IntegrityFinding[]
): RulesConsoleSummary {
  const byDomain = {} as Record<RuleDomain, number>;
  const domains: RuleDomain[] = ["orchestration", "governance", "communication", "predictive", "assist", "scenarios"];
  for (const d of domains) byDomain[d] = 0;
  let activeCount = 0;
  let archivedCount = 0;
  for (const r of rules) {
    byDomain[r.domain]++;
    if (r.status === "active") activeCount++;
    else if (r.status === "archived") archivedCount++;
  }
  return {
    totalRules: rules.length,
    byDomain,
    activeCount,
    archivedCount,
    issueCount: findings.length,
  };
}
