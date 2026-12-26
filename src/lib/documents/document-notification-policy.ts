/**
 * P42j: Declarative notification trigger, escalation and follow-up policy model.
 */

import type {
  DocumentNotificationKind,
  DocumentNotificationChannel,
  DocumentNotificationRecipientKind,
  DocumentNotificationSeverity,
  DocumentNotificationTriggerCode,
  DocumentNotificationDecision,
  DocumentEscalationCode,
  DocumentFollowUpKind,
  DocumentNotificationBuildContext,
} from "./document-notification-types";

type NotificationPolicyRule = {
  triggerCode: DocumentNotificationTriggerCode;
  kinds: DocumentNotificationKind[];
  severity: DocumentNotificationSeverity;
  channels: DocumentNotificationChannel[];
  recipientKinds: DocumentNotificationRecipientKind[];
  condition: (ctx: DocumentNotificationBuildContext) => boolean;
};

type EscalationPolicyRule = {
  code: DocumentEscalationCode;
  severity: DocumentNotificationSeverity;
  condition: (ctx: DocumentNotificationBuildContext) => boolean;
  recommendedActionKey: string;
};

type FollowUpPolicyRule = {
  kind: DocumentFollowUpKind;
  urgency: DocumentNotificationSeverity;
  condition: (ctx: DocumentNotificationBuildContext) => boolean;
  titleKey: string;
};

const SUPPORTED_DOC_TYPES = [
  "payment_confirmation", "receipt", "expense_receipt",
  "dunning", "delivery_note", "proforma_invoice",
];

const NOTIFICATION_RULES: NotificationPolicyRule[] = [
  {
    triggerCode: "guard_blocked",
    kinds: ["readiness_blocked"],
    severity: "high",
    channels: ["in_app", "activity_log"],
    recipientKinds: ["owner", "creator"],
    condition: (ctx) => ctx.hasBlockingGuardIssues,
  },
  {
    triggerCode: "compliance_violated",
    kinds: ["compliance_violation"],
    severity: "high",
    channels: ["in_app", "activity_log"],
    recipientKinds: ["owner", "finance_team"],
    condition: (ctx) => !ctx.complianceReady,
  },
  {
    triggerCode: "chain_blocked",
    kinds: ["chain_conflict"],
    severity: "high",
    channels: ["in_app", "activity_log"],
    recipientKinds: ["owner", "finance_team"],
    condition: (ctx) => !ctx.chainReady,
  },
  {
    triggerCode: "consequence_execution_failed",
    kinds: ["consequence_failed"],
    severity: "critical",
    channels: ["in_app", "activity_log"],
    recipientKinds: ["owner", "finance_team"],
    condition: (ctx) => ctx.hasConsequenceFailures,
  },
  {
    triggerCode: "attachment_requirement_unmet",
    kinds: ["attachment_missing"],
    severity: "medium",
    channels: ["in_app"],
    recipientKinds: ["owner", "creator"],
    condition: (ctx) => ctx.missingAttachmentCodes.length > 0,
  },
  {
    triggerCode: "status_changed",
    kinds: ["status_transition"],
    severity: "info",
    channels: ["activity_log"],
    recipientKinds: ["owner"],
    condition: () => true,
  },
];

const ESCALATION_RULES: EscalationPolicyRule[] = [
  {
    code: "repeated_guard_block",
    severity: "critical",
    condition: (ctx) => ctx.hasBlockingGuardIssues && ctx.openReasonCodes.length > 2,
    recommendedActionKey: "documentEscalations.resolveGuardBlocks",
  },
  {
    code: "persistent_compliance_violation",
    severity: "high",
    condition: (ctx) => !ctx.complianceReady && ctx.openReasonCodes.length > 1,
    recommendedActionKey: "documentEscalations.resolveCompliance",
  },
  {
    code: "unresolved_chain_conflict",
    severity: "high",
    condition: (ctx) => !ctx.chainReady,
    recommendedActionKey: "documentEscalations.resolveChainConflict",
  },
  {
    code: "consequence_failure_cascade",
    severity: "critical",
    condition: (ctx) => ctx.hasConsequenceFailures,
    recommendedActionKey: "documentEscalations.investigateConsequenceFailure",
  },
  {
    code: "critical_attachment_missing",
    severity: "high",
    condition: (ctx) => ctx.missingAttachmentCodes.length > 0,
    recommendedActionKey: "documentEscalations.uploadMissingAttachments",
  },
];

const FOLLOWUP_RULES: FollowUpPolicyRule[] = [
  {
    kind: "attachment_pending",
    urgency: "medium",
    condition: (ctx) => ctx.missingAttachmentCodes.length > 0,
    titleKey: "documentFollowUps.uploadMissingAttachment",
  },
  {
    kind: "manual_resolution",
    urgency: "high",
    condition: (ctx) => ctx.hasBlockingGuardIssues,
    titleKey: "documentFollowUps.resolveBlockingIssue",
  },
  {
    kind: "conflict_resolution",
    urgency: "high",
    condition: (ctx) => !ctx.chainReady,
    titleKey: "documentFollowUps.resolveChainConflict",
  },
  {
    kind: "review_required",
    urgency: "medium",
    condition: (ctx) => !ctx.complianceReady,
    titleKey: "documentFollowUps.reviewCompliance",
  },
  {
    kind: "status_action_pending",
    urgency: "low",
    condition: (ctx) => ctx.currentStatus === "draft",
    titleKey: "documentFollowUps.completeStatusAction",
  },
];

export function getNotificationPolicyForDocumentType(
  documentType: string
): NotificationPolicyRule[] {
  if (!SUPPORTED_DOC_TYPES.includes(documentType)) return [];
  return NOTIFICATION_RULES;
}

export function evaluateNotificationTriggers(
  ctx: DocumentNotificationBuildContext
): DocumentNotificationDecision[] {
  const rules = getNotificationPolicyForDocumentType(ctx.documentType);
  const decisions: DocumentNotificationDecision[] = [];

  for (const rule of rules) {
    if (rule.condition(ctx)) {
      decisions.push({
        triggerCode: rule.triggerCode,
        shouldNotify: true,
        severity: rule.severity,
        channels: rule.channels,
        recipientKinds: rule.recipientKinds,
        reasonCodes: ctx.openReasonCodes.slice(0, 5),
      });
    }
  }

  return decisions;
}

export function getEscalationRulesForDocumentType(
  documentType: string
): EscalationPolicyRule[] {
  if (!SUPPORTED_DOC_TYPES.includes(documentType)) return [];
  return ESCALATION_RULES;
}

export function getFollowUpRulesForDocumentType(
  documentType: string
): FollowUpPolicyRule[] {
  if (!SUPPORTED_DOC_TYPES.includes(documentType)) return [];
  return FOLLOWUP_RULES;
}

export function evaluateEscalationTriggers(
  ctx: DocumentNotificationBuildContext
): EscalationPolicyRule[] {
  return getEscalationRulesForDocumentType(ctx.documentType)
    .filter((rule) => rule.condition(ctx));
}

export function evaluateFollowUpTriggers(
  ctx: DocumentNotificationBuildContext
): FollowUpPolicyRule[] {
  return getFollowUpRulesForDocumentType(ctx.documentType)
    .filter((rule) => rule.condition(ctx));
}
