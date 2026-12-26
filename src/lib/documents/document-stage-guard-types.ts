/**
 * P42f: Central stage guard and readiness types.
 * Shared contract for guard decisions, blocking issues and readiness domains.
 */

export type DocumentReadinessDomain =
  | "attachment"
  | "snapshot"
  | "signature"
  | "consequence"
  | "chain"
  | "transition";

export type DocumentBlockingIssueCode =
  | "missing_required_attachment"
  | "invalid_attachment_category_state"
  | "duplicate_singleton_attachment"
  | "missing_required_snapshot"
  | "missing_required_signature"
  | "unresolved_status_consequence"
  | "invalid_document_chain_state"
  | "immutable_status_transition"
  | "illegal_status_transition"
  | "document_not_found";

export type DocumentBlockingSeverity = "error" | "warning" | "info";

export type DocumentGuardIssue = {
  code: DocumentBlockingIssueCode;
  domain: DocumentReadinessDomain;
  severity: DocumentBlockingSeverity;
  messageKey: string;
  metadata: Record<string, string> | null;
};

export type DocumentGuardDecision = {
  allowed: boolean;
  issues: DocumentGuardIssue[];
};

export type DocumentGuardEvaluation = {
  documentType: string;
  currentStatus: string;
  targetStatus: string;
  decision: DocumentGuardDecision;
  domainResults: Record<DocumentReadinessDomain, DocumentDomainResult>;
};

export type DocumentDomainResult = {
  domain: DocumentReadinessDomain;
  ready: boolean;
  issues: DocumentGuardIssue[];
};

export type DocumentTargetStatus = {
  status: string;
  labelKey: string;
  allowed: boolean;
  blockingIssueCount: number;
};
