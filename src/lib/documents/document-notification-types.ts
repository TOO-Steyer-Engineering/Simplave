/**
 * P42j: Central type contract for document notifications, escalations and follow-ups.
 * Document-type agnostic, stable codes, i18n-ready.
 */

export type DocumentNotificationKind =
  | "status_transition"
  | "readiness_blocked"
  | "compliance_violation"
  | "chain_conflict"
  | "consequence_failed"
  | "attachment_missing"
  | "overdue_followup"
  | "escalation_triggered";

export type DocumentNotificationChannel =
  | "in_app"
  | "activity_log"
  | "email_planned";

export type DocumentNotificationRecipientKind =
  | "owner"
  | "creator"
  | "finance_team"
  | "reviewer"
  | "explicit_user";

export type DocumentNotificationSeverity = "critical" | "high" | "medium" | "low" | "info";

export type DocumentNotificationTriggerCode =
  | "guard_blocked"
  | "compliance_violated"
  | "chain_blocked"
  | "consequence_execution_failed"
  | "attachment_requirement_unmet"
  | "status_changed"
  | "followup_overdue"
  | "escalation_age_threshold"
  | "escalation_repeated_block";

export type DocumentEscalationCode =
  | "repeated_guard_block"
  | "persistent_compliance_violation"
  | "unresolved_chain_conflict"
  | "consequence_failure_cascade"
  | "overdue_action"
  | "critical_attachment_missing";

export type DocumentFollowUpKind =
  | "review_required"
  | "attachment_pending"
  | "manual_resolution"
  | "conflict_resolution"
  | "status_action_pending"
  | "approval_pending";

export type DocumentFollowUpStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "dismissed"
  | "overdue";

export type DocumentNotificationDeliveryStatus =
  | "pending"
  | "delivered"
  | "acknowledged"
  | "dismissed"
  | "failed";

export type DocumentNotificationFilterKey =
  | "kind"
  | "channel"
  | "severity"
  | "recipientKind"
  | "deliveryStatus";

export type DocumentNotificationRecipient = {
  kind: DocumentNotificationRecipientKind;
  label: string | null;
  userId: string | null;
};

export type DocumentNotificationEvent = {
  id: string;
  documentType: string;
  documentId: string;
  kind: DocumentNotificationKind;
  triggerCode: DocumentNotificationTriggerCode;
  severity: DocumentNotificationSeverity;
  channel: DocumentNotificationChannel;
  recipients: DocumentNotificationRecipient[];
  titleKey: string;
  descriptionKey: string | null;
  reasonCodes: string[];
  metadata: Record<string, string>;
  deliveryStatus: DocumentNotificationDeliveryStatus;
  createdAt: string;
};

export type DocumentNotificationDecision = {
  triggerCode: DocumentNotificationTriggerCode;
  shouldNotify: boolean;
  severity: DocumentNotificationSeverity;
  channels: DocumentNotificationChannel[];
  recipientKinds: DocumentNotificationRecipientKind[];
  reasonCodes: string[];
};

export type DocumentEscalationItem = {
  id: string;
  documentType: string;
  documentId: string;
  code: DocumentEscalationCode;
  severity: DocumentNotificationSeverity;
  titleKey: string;
  descriptionKey: string | null;
  recommendedActionKey: string;
  reasonCodes: string[];
  metadata: Record<string, string>;
  createdAt: string;
};

export type DocumentFollowUpTask = {
  id: string;
  documentType: string;
  documentId: string;
  kind: DocumentFollowUpKind;
  status: DocumentFollowUpStatus;
  titleKey: string;
  descriptionKey: string | null;
  urgency: DocumentNotificationSeverity;
  reasonCodes: string[];
  metadata: Record<string, string>;
  createdAt: string;
  dueAt: string | null;
};

export type DocumentFollowUpSummary = {
  documentType: string;
  documentId: string;
  tasks: DocumentFollowUpTask[];
  totalOpen: number;
  totalResolved: number;
  totalOverdue: number;
};

export type DocumentNotificationSummary = {
  documentType: string;
  documentId: string;
  notifications: DocumentNotificationEvent[];
  escalations: DocumentEscalationItem[];
  followUps: DocumentFollowUpSummary;
  totalNotifications: number;
  totalEscalations: number;
  bySeverity: Record<string, number>;
  byKind: Record<string, number>;
};

export type DocumentNotificationBuildContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  complianceReady: boolean;
  chainReady: boolean;
  hasBlockingGuardIssues: boolean;
  hasConsequenceFailures: boolean;
  missingAttachmentCodes: string[];
  openReasonCodes: string[];
  evaluatedAt: string;
};
