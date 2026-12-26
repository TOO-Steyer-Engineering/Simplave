/**
 * P43j: Strict types for rule domains, normalized rule summaries, integrity findings, conflict classes, and console filters.
 */

export type RuleDomain =
  | "orchestration"
  | "governance"
  | "communication"
  | "predictive"
  | "assist"
  | "scenarios";

export type IntegrityStatus = "ok" | "warning" | "error";

export type ConflictClass =
  | "duplicate_scope"
  | "mutually_exclusive_priority"
  | "disabled_dependency"
  | "unreachable_template"
  | "shadowed_rule";

export type NormalizedRuleSummary = {
  id: string;
  domain: RuleDomain;
  code: string;
  name: string;
  status: string;
  triggerSource: string;
  effectiveScope: string;
  priority: number | null;
  updatedAt: string;
};

export type IntegrityFinding = {
  ruleId: string;
  domain: RuleDomain;
  conflictClass: ConflictClass;
  message: string;
  severity: IntegrityStatus;
  remediationHint: string | null;
};

export type RulesConsoleFilter = {
  domain?: RuleDomain;
  status?: string;
  triggerSource?: string;
};

export type RulesConsoleSummary = {
  totalRules: number;
  byDomain: Record<RuleDomain, number>;
  activeCount: number;
  archivedCount: number;
  issueCount: number;
};
