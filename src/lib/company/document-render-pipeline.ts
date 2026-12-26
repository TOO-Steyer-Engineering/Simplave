/**
 * D30: Document Render Pipeline
 * Central pipeline for Preview, Print-Check and PDF rendering.
 * Ensures all output paths use the same source for Template, Legal Entity,
 * Snapshot, and Revision data.
 */

import {
  getDocumentRenderContext,
  type DocumentChainContextInput,
  type DocumentChainContextResult,
} from "./document-chain";
import {
  runPrintCheck,
  type PrintCheckResult,
  type DocumentTemplateContext,
} from "@/lib/templates/document-template-integration";
import type { ResolvedLetterheadProfile } from "@/lib/company/letterhead-profile-types";
import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";

export type DocumentRenderPipelineInput = {
  tenantId: string;
  documentType: DocumentChainType;
  documentId: string;
  documentNumber: string | null;
  lifecycleStage: DocumentLifecycleStage;
  explicitLegalEntityId?: string | null;
  locationId?: string | null;
  projectId?: string | null;
  explicitTemplateId?: string | null;
  documentTypeId?: string | null;
  persistedSnapshot?: unknown;
};

export type DocumentRenderPipelineResult = {
  chainContext: DocumentChainContextResult;
  letterhead: ResolvedLetterheadProfile;
  printCheck: PrintCheckResult;
  canRender: boolean;
  renderBlockers: string[];
};

export async function getDocumentRenderPipeline(
  input: DocumentRenderPipelineInput
): Promise<DocumentRenderPipelineResult> {
  const chainInput: DocumentChainContextInput = {
    tenantId: input.tenantId,
    documentType: input.documentType,
    lifecycleStage: input.lifecycleStage,
    explicitLegalEntityId: input.explicitLegalEntityId,
    locationId: input.locationId,
    projectId: input.projectId,
    explicitTemplateId: input.explicitTemplateId,
    documentTypeId: input.documentTypeId,
    persistedSnapshot: input.persistedSnapshot,
  };

  const chainContext = await getDocumentRenderContext(chainInput);

  const printCheckCtx: DocumentTemplateContext = {
    template: chainContext.template,
    documentType: input.documentType,
    documentId: input.documentId,
    documentNumber: input.documentNumber,
    documentStatus: input.lifecycleStage,
    snapshotPresent: chainContext.companyData.snapshot !== null,
    legalEntityId: chainContext.legalEntityId,
    legalEntityName: null,
  };

  const printCheck = runPrintCheck(printCheckCtx);

  const renderBlockers = printCheck.blockers.map((b) => b.key);

  return {
    chainContext,
    letterhead: chainContext.letterhead,
    printCheck,
    canRender: printCheck.isOutputReady,
    renderBlockers,
  };
}
