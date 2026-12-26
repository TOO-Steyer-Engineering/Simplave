/**
 * D28: Document Mail Handoff
 * Typed handoff interface between Document Delivery and existing Mail Area.
 * Does NOT perform mail execution – only prepares and validates the handoff payload.
 */

import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";
import type { DocumentDeliveryContext } from "./document-delivery";
import { rewriteMailRecipientForSandbox, sandboxMailRedirectFromEnv } from "./mail-sandbox-recipient";

export type DocumentMailHandoffStatus =
  | "not_ready"
  | "ready"
  | "handed_off"
  | "execution_pending";

export type DocumentMailHandoffBlocker = {
  key: string;
  i18nKey: string;
};

export type DocumentMailHandoffPayload = {
  documentType: DocumentChainType;
  documentId: string;
  revisionNumber: number;
  lifecycleStage: DocumentLifecycleStage;
  recipientEmail: string | null;
  senderName: string | null;
  replyTo: string | null;
  subject: string | null;
  snapshotPresent: boolean;
  templateId: string | null;
  legalEntityId: string | null;
  attachmentReference: string | null;
  warnings: string[];
};

export type DocumentMailHandoffResult = {
  status: DocumentMailHandoffStatus;
  payload: DocumentMailHandoffPayload | null;
  blockers: DocumentMailHandoffBlocker[];
  isReady: boolean;
};

export type BuildMailHandoffInput = {
  deliveryContext: DocumentDeliveryContext;
  recipientEmail: string | null;
  senderName: string | null;
  replyTo: string | null;
  subject: string | null;
  attachmentReference: string | null;
  mailModeEnabled: boolean;
  hasActiveMailIdentity: boolean;
};

const SENDABLE_STAGES = new Set<DocumentLifecycleStage>([
  "sent", "finalized", "paid", "accepted",
]);

export function buildDocumentMailHandoff(
  input: BuildMailHandoffInput
): DocumentMailHandoffResult {
  const blockers: DocumentMailHandoffBlocker[] = [];
  const ctx = input.deliveryContext;

  if (!input.recipientEmail) {
    blockers.push({
      key: "no_recipient",
      i18nKey: "company.mailHandoff.blockers.noRecipient",
    });
  }

  if (!SENDABLE_STAGES.has(ctx.lifecycleStage) && ctx.lifecycleStage !== "draft") {
    blockers.push({
      key: "invalid_status",
      i18nKey: "company.mailHandoff.blockers.invalidStatus",
    });
  }

  if (!ctx.snapshotPresent && SENDABLE_STAGES.has(ctx.lifecycleStage)) {
    blockers.push({
      key: "no_snapshot",
      i18nKey: "company.mailHandoff.blockers.noSnapshot",
    });
  }

  if (!input.mailModeEnabled) {
    blockers.push({
      key: "mail_disabled",
      i18nKey: "company.mailHandoff.blockers.mailDisabled",
    });
  }

  if (input.mailModeEnabled && !input.hasActiveMailIdentity) {
    blockers.push({
      key: "no_identity",
      i18nKey: "company.mailHandoff.blockers.noIdentity",
    });
  }

  const isReady = blockers.length === 0;

  const payload: DocumentMailHandoffPayload = {
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    revisionNumber: ctx.revisionNumber,
    lifecycleStage: ctx.lifecycleStage,
    recipientEmail: rewriteMailRecipientForSandbox(
      input.recipientEmail,
      sandboxMailRedirectFromEnv(),
    ),
    senderName: input.senderName,
    replyTo: input.replyTo,
    subject: input.subject,
    snapshotPresent: ctx.snapshotPresent,
    templateId: ctx.templateId,
    legalEntityId: ctx.legalEntityId,
    attachmentReference: input.attachmentReference,
    warnings: ctx.warnings,
  };

  return {
    status: isReady ? "ready" : "not_ready",
    payload: isReady ? payload : null,
    blockers,
    isReady,
  };
}

export function summarizeMailHandoffResult(
  result: DocumentMailHandoffResult
): string {
  if (result.isReady) {
    const p = result.payload;
    if (!p) return "Ready (no payload)";
    return `Mail ready: ${p.documentType} ${p.documentId.slice(0, 8)}… → ${p.recipientEmail ?? "–"}`;
  }

  const blockerKeys = result.blockers.map((b) => b.key).join(", ");
  return `Not ready: ${blockerKeys}`;
}
