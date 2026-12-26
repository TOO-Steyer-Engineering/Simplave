/**
 * P42n: Type contract for resolution actions, operational playbooks, and exception closure.
 */

export type ResolutionActionCode =
  | "request_attachment"
  | "review_policy_violation"
  | "resolve_chain_conflict"
  | "verify_payment_status"
  | "close_followup"
  | "acknowledge_escalation"
  | "rerun_export"
  | "manual_review_required";

export type ResolutionActionKind = "corrective" | "investigative" | "confirmatory" | "manual";

export type ResolutionStatus = "recommended" | "in_progress" | "completed" | "skipped" | "not_applicable";

export type ResolutionOutcome = "resolved" | "partially_resolved" | "unresolved" | "escalated" | "dismissed";

export type PlaybookCode =
  | "fix_missing_attachment"
  | "resolve_compliance_violation"
  | "resolve_chain_conflict"
  | "investigate_consequence_failure"
  | "complete_open_followup"
  | "handle_escalation"
  | "review_readiness_block"
  | "rerun_failed_export";

export type ClosureDecisionCode = "auto_resolved" | "manually_resolved" | "still_open" | "non_actionable" | "escalated_further";

export type ClosureReasonCode =
  | "all_issues_resolved"
  | "compliance_restored"
  | "chain_cleared"
  | "attachment_uploaded"
  | "followup_completed"
  | "escalation_handled"
  | "remaining_open_issues"
  | "not_applicable";

export type ResolutionPriority = "critical" | "high" | "medium" | "low";

export type DocumentResolutionAction = {
  code: ResolutionActionCode;
  kind: ResolutionActionKind;
  titleKey: string;
  descriptionKey: string | null;
  priority: ResolutionPriority;
  status: ResolutionStatus;
};

export type DocumentOperationalPlaybook = {
  code: PlaybookCode;
  titleKey: string;
  descriptionKey: string;
  actions: DocumentResolutionAction[];
  priority: ResolutionPriority;
  applicableWhen: string;
};

export type DocumentResolutionPlan = {
  documentType: string;
  documentId: string;
  playbooks: DocumentOperationalPlaybook[];
  totalActions: number;
  totalRecommended: number;
};

export type DocumentClosureDecision = {
  code: ClosureDecisionCode;
  reasonCode: ClosureReasonCode;
  isResolved: boolean;
  remainingIssueCount: number;
};

export type DocumentResolutionSummary = {
  documentType: string;
  documentId: string;
  plan: DocumentResolutionPlan;
  closure: DocumentClosureDecision;
  overallOutcome: ResolutionOutcome;
};

export type ResolutionBuildContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  complianceReady: boolean;
  chainReady: boolean;
  hasBlockingIssues: boolean;
  hasConsequenceFailures: boolean;
  hasMissingAttachments: boolean;
  hasOpenFollowUps: boolean;
  hasEscalations: boolean;
  openIssueCount: number;
};
