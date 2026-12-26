/**
 * P42g: Central compliance, policy visibility and audit trace types.
 * Shared contract for matrix aggregation, UI rendering and action integration.
 */

export type ComplianceDomain =
  | "attachment"
  | "snapshot"
  | "signature"
  | "consequence"
  | "chain"
  | "stage_guard";

export type ComplianceRuleCode =
  | "attachment_required"
  | "attachment_category_valid"
  | "attachment_singleton"
  | "snapshot_required"
  | "signature_required"
  | "consequence_resolved"
  | "chain_valid"
  | "transition_legal"
  | "transition_immutable";

export type ComplianceRuleStatus =
  | "satisfied"
  | "violated"
  | "not_applicable"
  | "warning";

export type ComplianceSeverity = "error" | "warning" | "info";

export type ComplianceSourceKind =
  | "attachment_policy"
  | "attachment_requirement"
  | "snapshot_rule"
  | "signature_config"
  | "consequence_rule"
  | "chain_rule"
  | "stage_transition_rule";

export type ComplianceDecisionCode =
  | "allowed"
  | "blocked_attachment"
  | "blocked_signature"
  | "blocked_snapshot"
  | "blocked_consequence"
  | "blocked_chain"
  | "blocked_transition"
  | "blocked_immutable";

export type DocumentComplianceRule = {
  domain: ComplianceDomain;
  ruleCode: ComplianceRuleCode;
  status: ComplianceRuleStatus;
  severity: ComplianceSeverity;
  sourceKind: ComplianceSourceKind;
  labelKey: string;
  descriptionKey: string;
  details: Record<string, string> | null;
};

export type DocumentComplianceMatrixEntry = {
  domain: ComplianceDomain;
  rules: DocumentComplianceRule[];
  domainReady: boolean;
};

export type DocumentComplianceMatrix = {
  documentType: string;
  currentStatus: string;
  targetStatus: string | null;
  entries: DocumentComplianceMatrixEntry[];
  overallReady: boolean;
  violationCount: number;
  warningCount: number;
};

export type DocumentPolicyVisibilityItem = {
  domain: ComplianceDomain;
  ruleCode: ComplianceRuleCode;
  labelKey: string;
  descriptionKey: string;
  applies: boolean;
  statusLabelKey: string;
};

export type DocumentAuditTraceEntry = {
  domain: ComplianceDomain;
  ruleCode: ComplianceRuleCode;
  decisionCode: ComplianceDecisionCode;
  severity: ComplianceSeverity;
  outcome: "pass" | "fail" | "skip";
  messageKey: string;
  sourceKind: ComplianceSourceKind;
  metadata: Record<string, string> | null;
  timestamp: string;
};

export type DocumentAuditTrace = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  targetStatus: string;
  entries: DocumentAuditTraceEntry[];
  finalDecision: ComplianceDecisionCode;
  evaluatedAt: string;
};

export type DocumentComplianceEvaluationSummary = {
  matrix: DocumentComplianceMatrix;
  policyItems: DocumentPolicyVisibilityItem[];
  trace: DocumentAuditTrace | null;
};
