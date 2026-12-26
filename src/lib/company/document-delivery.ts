/**
 * D21: Document Mail & Delivery Chain
 * Centralized delivery context for final document dispatch.
 * Ensures every sent document is traceable to its snapshot, template, legal entity, and revision.
 */

import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";

export type DocumentDeliveryChannel = "manual_download" | "email";

export type DocumentDeliveryContext = {
  documentType: DocumentChainType;
  documentId: string;
  revisionNumber: number;
  lifecycleStage: DocumentLifecycleStage;
  snapshotPresent: boolean;
  templateId: string | null;
  templateName: string | null;
  legalEntityId: string | null;
  legalEntityName: string | null;
  deliveryChannel: DocumentDeliveryChannel;
  deliveredAt: string;
  warnings: string[];
};

export type DocumentDeliveryArtifact = {
  documentId: string;
  revisionNumber: number;
  renderedWithSnapshot: boolean;
  templateId: string | null;
  legalEntityId: string | null;
};

export type DocumentDeliverySummary = {
  documentType: DocumentChainType;
  documentId: string;
  channel: DocumentDeliveryChannel;
  deliveredAt: string;
  revisionNumber: number;
  snapshotPresent: boolean;
  warningCount: number;
};

export type DocumentDeliveryValidationResult = {
  valid: boolean;
  errors: string[];
};

export type BuildDocumentDeliveryContextInput = {
  documentType: DocumentChainType;
  documentId: string;
  revisionNumber: number;
  lifecycleStage: DocumentLifecycleStage;
  snapshotPresent: boolean;
  templateId?: string | null;
  templateName?: string | null;
  legalEntityId?: string | null;
  legalEntityName?: string | null;
  deliveryChannel: DocumentDeliveryChannel;
};

export function buildDocumentDeliveryContext(
  input: BuildDocumentDeliveryContextInput
): DocumentDeliveryContext {
  const warnings: string[] = [];

  if (!input.snapshotPresent) {
    warnings.push("company.delivery.warnings.noSnapshot");
  }

  if (!input.legalEntityId) {
    warnings.push("company.delivery.warnings.noLegalEntity");
  }

  if (!input.templateId) {
    warnings.push("company.delivery.warnings.noTemplate");
  }

  return {
    documentType: input.documentType,
    documentId: input.documentId,
    revisionNumber: input.revisionNumber,
    lifecycleStage: input.lifecycleStage,
    snapshotPresent: input.snapshotPresent,
    templateId: input.templateId ?? null,
    templateName: input.templateName ?? null,
    legalEntityId: input.legalEntityId ?? null,
    legalEntityName: input.legalEntityName ?? null,
    deliveryChannel: input.deliveryChannel,
    deliveredAt: new Date().toISOString(),
    warnings,
  };
}

export function validateDocumentDeliveryContext(
  data: unknown
): DocumentDeliveryValidationResult {
  const errors: string[] = [];

  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Delivery context is not an object."] };
  }

  const ctx = data as Record<string, unknown>;

  if (!ctx.documentType || typeof ctx.documentType !== "string") {
    errors.push("Missing or invalid documentType.");
  }
  if (!ctx.documentId || typeof ctx.documentId !== "string") {
    errors.push("Missing or invalid documentId.");
  }
  if (typeof ctx.revisionNumber !== "number" || ctx.revisionNumber < 1) {
    errors.push("Missing or invalid revisionNumber.");
  }
  if (!ctx.deliveryChannel || typeof ctx.deliveryChannel !== "string") {
    errors.push("Missing or invalid deliveryChannel.");
  }
  if (!ctx.deliveredAt || typeof ctx.deliveredAt !== "string") {
    errors.push("Missing or invalid deliveredAt.");
  }

  return { valid: errors.length === 0, errors };
}

export function summarizeDocumentDelivery(
  ctx: DocumentDeliveryContext
): string {
  const parts: string[] = [];

  parts.push(`${ctx.documentType} ${ctx.documentId.slice(0, 8)}…`);
  parts.push(`Rev. ${ctx.revisionNumber}`);
  parts.push(`Channel: ${ctx.deliveryChannel}`);
  parts.push(`Snapshot: ${ctx.snapshotPresent ? "yes" : "no"}`);

  if (ctx.templateName) {
    parts.push(`Template: ${ctx.templateName}`);
  }

  if (ctx.legalEntityName) {
    parts.push(`Entity: ${ctx.legalEntityName}`);
  }

  parts.push(`At: ${ctx.deliveredAt}`);

  if (ctx.warnings.length > 0) {
    parts.push(`Warnings: ${ctx.warnings.length}`);
  }

  return parts.join(" | ");
}
