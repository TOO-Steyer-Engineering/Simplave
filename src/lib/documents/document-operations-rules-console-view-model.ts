/**
 * P43j: View models for list rows, domain summaries, integrity badges, and conflict panels.
 */

import type { NormalizedRuleSummary, IntegrityFinding, RulesConsoleSummary, ConflictClass } from "./document-operations-rules-console-types";

export type RuleListRowViewModel = {
  id: string;
  domain: string;
  code: string;
  name: string;
  status: string;
  triggerSource: string;
  effectiveScope: string;
  priority: number | null;
  updatedAt: string;
};

export type DomainSummaryViewModel = {
  domain: string;
  count: number;
  activeCount: number;
};

export type IntegrityBadgeViewModel = {
  status: "ok" | "warning" | "error";
  issueCount: number;
};

export type ConflictPanelViewModel = {
  findings: Array<{
    ruleId: string;
    domain: string;
    conflictClass: ConflictClass;
    message: string;
    severity: string;
    remediationHint: string | null;
  }>;
};

export function mapRuleToListRow(rule: NormalizedRuleSummary): RuleListRowViewModel {
  return {
    id: rule.id,
    domain: rule.domain,
    code: rule.code,
    name: rule.name,
    status: rule.status,
    triggerSource: rule.triggerSource,
    effectiveScope: rule.effectiveScope,
    priority: rule.priority,
    updatedAt: rule.updatedAt,
  };
}

export function mapToDomainSummary(summary: RulesConsoleSummary): DomainSummaryViewModel[] {
  return Object.entries(summary.byDomain).map(([domain, count]) => ({
    domain,
    count,
    activeCount: count,
  }));
}

export function buildIntegrityBadge(summary: RulesConsoleSummary): IntegrityBadgeViewModel {
  const status = summary.issueCount > 0 ? "warning" : "ok";
  return { status, issueCount: summary.issueCount };
}

export function mapFindingsToConflictPanel(findings: IntegrityFinding[]): ConflictPanelViewModel {
  return {
    findings: findings.map((f) => ({
      ruleId: f.ruleId,
      domain: f.domain,
      conflictClass: f.conflictClass,
      message: f.message,
      severity: f.severity,
      remediationHint: f.remediationHint,
    })),
  };
}
