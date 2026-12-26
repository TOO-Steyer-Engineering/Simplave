/**
 * P42h: Central types for cross-document chain enforcement and consequence automation.
 * Stable codes for guards, planner, executor, UI and tests.
 */

export type ChainRelationKind =
  | "parent"
  | "child"
  | "sibling"
  | "predecessor"
  | "successor"
  | "reference";

export type ChainRuleCode =
  | "predecessor_must_be_finalized"
  | "predecessor_must_not_be_void"
  | "child_must_not_exceed_parent"
  | "sibling_conflict"
  | "circular_dependency"
  | "missing_required_predecessor"
  | "void_propagation_required";

export type ChainIssueCode =
  | "chain_predecessor_not_finalized"
  | "chain_predecessor_void"
  | "chain_child_exceeds_parent"
  | "chain_sibling_conflict"
  | "chain_circular_dependency"
  | "chain_missing_predecessor"
  | "chain_void_propagation_needed";

export type ChainIssueSeverity = "error" | "warning" | "info";

export type ConsequenceKind =
  | "update_related_status"
  | "set_flag"
  | "harmonize_chain_status"
  | "recalculate_readiness"
  | "notify_related"
  | "void_cascade";

export type ConsequenceStatus =
  | "planned"
  | "executed"
  | "skipped"
  | "failed"
  | "not_applicable";

export type ConsequenceExecutionMode = "sync" | "deferred" | "manual";

export type ConsequenceTargetKind = "document" | "chain" | "flag" | "notification";

export type DocumentChainIssue = {
  code: ChainIssueCode;
  ruleCode: ChainRuleCode;
  severity: ChainIssueSeverity;
  relatedDocumentType: string | null;
  relatedDocumentId: string | null;
  relationKind: ChainRelationKind | null;
  messageKey: string;
  metadata: Record<string, string> | null;
};

export type DocumentChainEvaluation = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  targetStatus: string;
  issues: DocumentChainIssue[];
  chainReady: boolean;
};

export type PlannedDocumentConsequence = {
  id: string;
  kind: ConsequenceKind;
  status: ConsequenceStatus;
  executionMode: ConsequenceExecutionMode;
  targetKind: ConsequenceTargetKind;
  targetDocumentType: string | null;
  targetDocumentId: string | null;
  description: string;
  labelKey: string;
  metadata: Record<string, string> | null;
};

export type ExecutedDocumentConsequence = PlannedDocumentConsequence & {
  executedAt: string | null;
  errorCode: string | null;
  errorMessageKey: string | null;
};

export type DocumentConsequenceSummary = {
  documentType: string;
  documentId: string;
  triggerStatus: string;
  consequences: ExecutedDocumentConsequence[];
  totalPlanned: number;
  totalExecuted: number;
  totalFailed: number;
  totalSkipped: number;
  evaluatedAt: string;
};
