/**
 * D16: Document Chain Completion
 * Unified resolution logic for Quote, Invoice, and Credit Note document chains.
 * All document flows MUST use this layer instead of ad-hoc per-route logic.
 */

import { resolveInvoiceLegalEntityAssignment } from "./legal-entity-assignment";
import { resolveTemplate, type TemplateResolutionResult } from "@/lib/templates/resolve-template";
import type { ResolvedLetterheadProfile } from "@/lib/company/letterhead-profile-types";
import {
  getSnapshotOrEffectiveContext,
  buildCompanySnapshotForConsumer,
  type CompanySnapshot,
} from "./snapshot";
import type { EffectiveCompanyContextConsumer, EffectiveCompanyContextResult } from "./effective-context";

export type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";
export { isSnapshotRequiredForDocumentStatus } from "./document-lifecycle";

import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";
import { isSnapshotRequiredForDocumentStatus } from "./document-lifecycle";

export type DocumentChainContextInput = {
  tenantId: string;
  documentType: DocumentChainType;
  lifecycleStage: DocumentLifecycleStage;
  explicitLegalEntityId?: string | null;
  /** Optional Standort für Bank-Auflösung (Priorität 2). */
  locationId?: string | null;
  projectId?: string | null;
  explicitTemplateId?: string | null;
  documentTypeId?: string | null;
  persistedSnapshot?: unknown;
};

export type DocumentChainContextResult = {
  legalEntityId: string | null;
  legalEntitySource: "explicit" | "project" | "primary" | "none";
  template: TemplateResolutionResult | null;
  letterhead: ResolvedLetterheadProfile;
  companyData: {
    snapshot: CompanySnapshot | null;
    effectiveContext: EffectiveCompanyContextResult | null;
    source: "snapshot" | "live";
  };
  snapshotRequired: boolean;
  warnings: string[];
};

const DOCUMENT_CONSUMER_MAP: Record<DocumentChainType, {
  draft: EffectiveCompanyContextConsumer;
  final: EffectiveCompanyContextConsumer;
}> = {
  quote: { draft: "quote_preview", final: "quote_pdf" },
  invoice: { draft: "template_preview", final: "invoice_pdf" },
  credit_note: { draft: "template_preview", final: "credit_note_pdf" },
  order: { draft: "template_preview", final: "order_confirmation_pdf" },
  dunning: { draft: "template_preview", final: "dunning_pdf" },
  delivery_note: { draft: "template_preview", final: "delivery_note_pdf" },
  hr_contract: { draft: "template_preview", final: "hr_contract_pdf" },
  hr_letter: { draft: "template_preview", final: "hr_letter_pdf" },
  proforma_invoice: { draft: "template_preview", final: "proforma_invoice_pdf" },
  receipt: { draft: "template_preview", final: "receipt_pdf" },
  expense_receipt: { draft: "template_preview", final: "expense_receipt_pdf" },
  payment_confirmation: { draft: "template_preview", final: "payment_confirmation_pdf" },
};

function getConsumerForDocument(
  documentType: DocumentChainType,
  stage: DocumentLifecycleStage
): EffectiveCompanyContextConsumer {
  const map = DOCUMENT_CONSUMER_MAP[documentType];
  return isSnapshotRequiredForDocumentStatus(stage) ? map.final : map.draft;
}

export async function resolveDocumentLegalEntity(input: {
  tenantId: string;
  explicitLegalEntityId?: string | null;
  projectId?: string | null;
}): Promise<{ legalEntityId: string | null; source: "explicit" | "project" | "primary" | "none" }> {
  const result = await resolveInvoiceLegalEntityAssignment({
    tenantId: input.tenantId,
    explicitLegalEntityId: input.explicitLegalEntityId,
    projectId: input.projectId,
  });
  return { legalEntityId: result.legalEntityId, source: result.source };
}

export async function resolveDocumentTemplate(input: {
  tenantId: string;
  documentTypeId: string;
  explicitTemplateId?: string | null;
  legalEntityId?: string | null;
}): Promise<TemplateResolutionResult | null> {
  return resolveTemplate({
    tenantId: input.tenantId,
    documentTypeId: input.documentTypeId,
    explicitTemplateId: input.explicitTemplateId,
    legalEntityId: input.legalEntityId,
  });
}

export async function getDocumentRenderContext(
  input: DocumentChainContextInput
): Promise<DocumentChainContextResult> {
  const warnings: string[] = [];

  const entityResult = await resolveDocumentLegalEntity({
    tenantId: input.tenantId,
    explicitLegalEntityId: input.explicitLegalEntityId,
    projectId: input.projectId,
  });

  let template: TemplateResolutionResult | null = null;
  if (input.documentTypeId) {
    template = await resolveDocumentTemplate({
      tenantId: input.tenantId,
      documentTypeId: input.documentTypeId,
      explicitTemplateId: input.explicitTemplateId,
      legalEntityId: entityResult.legalEntityId,
    });
  }

  const consumer = getConsumerForDocument(input.documentType, input.lifecycleStage);
  const snapshotRequired = isSnapshotRequiredForDocumentStatus(input.lifecycleStage);

  const companyResult = await getSnapshotOrEffectiveContext({
    tenantId: input.tenantId,
    consumer,
    legalEntityId: entityResult.legalEntityId,
    locationId: input.locationId,
    persistedSnapshot: input.persistedSnapshot,
  });

  warnings.push(...companyResult.warnings);

  const { resolveLetterheadProfile } = await import("@/lib/company/letterhead-profiles.server");
  const letterhead = await resolveLetterheadProfile({
    tenantId: input.tenantId,
    documentTypeId: input.documentTypeId,
    documentTypeCode: input.documentType,
  });

  return {
    legalEntityId: entityResult.legalEntityId,
    legalEntitySource: entityResult.source,
    template,
    letterhead,
    companyData: {
      snapshot: companyResult.snapshot,
      effectiveContext: companyResult.effectiveContext,
      source: companyResult.source,
    },
    snapshotRequired,
    warnings,
  };
}
