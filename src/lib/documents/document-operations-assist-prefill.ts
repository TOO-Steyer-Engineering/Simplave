/**
 * P43e: Deterministic builders for note drafts, evidence request payloads, escalation draft inputs, collaborator prompts, and follow-up reminders.
 */

export type PrefillContext = {
  documentType: string;
  documentId: string;
  operationType?: string | null;
  severity?: string | null;
  assigneeLabel?: string | null;
};

export function buildNoteDraft(context: PrefillContext): string {
  return `[${context.documentType}/${context.documentId}] Operation note – ${context.operationType ?? "general"}`;
}

export function buildEvidenceRequestPayload(context: PrefillContext): Record<string, unknown> {
  return {
    documentType: context.documentType,
    documentId: context.documentId,
    requestType: "evidence",
    message: `Please provide evidence for ${context.documentType} ${context.documentId}`,
  };
}

export function buildEscalationDraftInput(context: PrefillContext): Record<string, unknown> {
  return {
    documentType: context.documentType,
    documentId: context.documentId,
    reason: `Assist escalation – ${context.severity ?? "medium"} severity`,
    suggestedLevel: context.severity === "critical" ? 3 : 2,
  };
}

export function buildCollaboratorPrompt(context: PrefillContext): string {
  return `External collaboration requested for ${context.documentType}/${context.documentId}. ${context.assigneeLabel ? `Assignee: ${context.assigneeLabel}` : ""}`;
}

export function buildFollowUpReminder(context: PrefillContext): Record<string, unknown> {
  return {
    documentType: context.documentType,
    documentId: context.documentId,
    reminderType: "follow_up",
    message: `Follow-up required for ${context.documentType} ${context.documentId}`,
  };
}
