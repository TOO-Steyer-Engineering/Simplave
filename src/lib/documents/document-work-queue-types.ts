/**
 * P42l: Central type contract for the global document inbox, work queue, and exception handling layer.
 */

export type DocumentWorkItemKind =
  | "readiness_blocker"
  | "compliance_issue"
  | "chain_conflict"
  | "consequence_failure"
  | "notification"
  | "escalation"
  | "followup"
  | "attachment_missing"
  | "export_warning";

export type DocumentWorkItemStatus = "open" | "in_progress" | "resolved" | "dismissed";

export type DocumentWorkItemPriority = "critical" | "high" | "medium" | "low";

export type DocumentWorkItemSeverity = "critical" | "high" | "medium" | "low" | "info";

export type DocumentWorkItemSourceDomain =
  | "readiness"
  | "compliance"
  | "chain_enforcement"
  | "consequence"
  | "notification"
  | "escalation"
  | "followup"
  | "attachment"
  | "export";

export type DocumentExceptionCode =
  | "blocking"
  | "overdue"
  | "missing_required_data"
  | "policy_violation"
  | "chain_conflict"
  | "consequence_failure"
  | "followup_open"
  | "escalation_required";

export type DocumentExceptionCategory =
  | "blocking"
  | "overdue"
  | "missing_required_data"
  | "policy_violation"
  | "chain_conflict"
  | "consequence_failure"
  | "followup_open"
  | "escalation_required"
  | "none";

export type DocumentDueState = "overdue" | "due_soon" | "on_track" | "no_due_date";

export type DocumentQueueFilterKey =
  | "documentType"
  | "severity"
  | "priority"
  | "status"
  | "dueState"
  | "sourceDomain"
  | "exceptionCategory"
  | "search";

export type DocumentQueueSortKey =
  | "priority"
  | "severity"
  | "createdAt"
  | "documentType"
  | "status"
  | "dueState";

export type DocumentWorkItemLink = {
  href: string;
  label: string;
};

export type DocumentWorkItemReason = {
  code: string;
  descriptionKey: string;
};

export type DocumentWorkItem = {
  id: string;
  documentType: string;
  documentId: string;
  documentLabel: string;
  kind: DocumentWorkItemKind;
  status: DocumentWorkItemStatus;
  priority: DocumentWorkItemPriority;
  severity: DocumentWorkItemSeverity;
  sourceDomain: DocumentWorkItemSourceDomain;
  exceptionCode: DocumentExceptionCode | null;
  exceptionCategory: DocumentExceptionCategory;
  dueState: DocumentDueState;
  titleKey: string;
  reasons: DocumentWorkItemReason[];
  link: DocumentWorkItemLink;
  metadata: Record<string, string>;
  createdAt: string;
};

export type DocumentExceptionSummary = {
  totalExceptions: number;
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
  topReasonCodes: string[];
};

export type DocumentWorkQueueStats = {
  totalItems: number;
  totalOpen: number;
  totalResolved: number;
  byPriority: Record<string, number>;
  bySeverity: Record<string, number>;
  byDocumentType: Record<string, number>;
  bySourceDomain: Record<string, number>;
  byDueState: Record<string, number>;
};

export type DocumentInboxSummary = {
  stats: DocumentWorkQueueStats;
  exceptions: DocumentExceptionSummary;
  workItems: DocumentWorkItem[];
};

export type DocumentWorkQueueBuildContext = {
  documentType: string;
  documentId: string;
  documentLabel: string;
  currentStatus: string;
  hasBlockingGuardIssues: boolean;
  complianceReady: boolean;
  chainReady: boolean;
  hasConsequenceFailures: boolean;
  missingAttachmentCodes: string[];
  openReasonCodes: string[];
  escalationCodes: string[];
  followUpKinds: string[];
  notificationTriggerCodes: string[];
};
