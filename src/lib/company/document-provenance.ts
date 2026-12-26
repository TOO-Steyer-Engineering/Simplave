/**
 * D17: Document Auditability & Provenance
 * Centralized provenance building for document render chains.
 * Provides structured, human-readable audit trail without duplicating snapshot logic.
 */

import {
  getDocumentRenderContext,
  type DocumentChainType,
  type DocumentLifecycleStage,
  type DocumentChainContextInput,
  type DocumentChainContextResult,
} from "./document-chain";

export type DocumentProvenanceLegalEntity = {
  resolvedId: string | null;
  source: "explicit" | "project" | "primary" | "none";
};

export type DocumentProvenanceTemplate = {
  resolvedId: string | null;
  resolvedName: string | null;
  source: "explicit" | "legal_entity_specific" | "tenant_default" | "none";
};

export type DocumentProvenanceSnapshot = {
  present: boolean;
  source: "persisted" | "live_fallback" | "legacy_live_fallback";
};

export type DocumentProvenanceSource = "snapshot" | "live";

export type DocumentProvenanceWarnings = {
  items: string[];
  count: number;
};

export type DocumentProvenance = {
  documentType: DocumentChainType;
  documentId: string;
  lifecycleStage: DocumentLifecycleStage;
  legalEntity: DocumentProvenanceLegalEntity;
  template: DocumentProvenanceTemplate;
  snapshot: DocumentProvenanceSnapshot;
  renderMode: DocumentProvenanceSource;
  warnings: DocumentProvenanceWarnings;
  createdAt: string;
};

export async function buildDocumentProvenance(input: {
  documentId: string;
  chainInput: DocumentChainContextInput;
}): Promise<DocumentProvenance> {
  const ctx = await getDocumentRenderContext(input.chainInput);
  return buildProvenanceFromContext(input.documentId, input.chainInput, ctx);
}

function buildProvenanceFromContext(
  documentId: string,
  input: DocumentChainContextInput,
  ctx: DocumentChainContextResult
): DocumentProvenance {
  const snapshotPresent = ctx.companyData.source === "snapshot";
  let snapshotSource: DocumentProvenanceSnapshot["source"];

  if (snapshotPresent) {
    snapshotSource = "persisted";
  } else if (input.persistedSnapshot === null || input.persistedSnapshot === undefined) {
    snapshotSource = "legacy_live_fallback";
  } else {
    snapshotSource = "live_fallback";
  }

  return {
    documentType: input.documentType,
    documentId,
    lifecycleStage: input.lifecycleStage,
    legalEntity: {
      resolvedId: ctx.legalEntityId,
      source: ctx.legalEntitySource,
    },
    template: {
      resolvedId: ctx.template?.templateId ?? null,
      resolvedName: ctx.template?.templateName ?? null,
      source: ctx.template?.source ?? "none",
    },
    snapshot: {
      present: snapshotPresent,
      source: snapshotSource,
    },
    renderMode: ctx.companyData.source,
    warnings: {
      items: ctx.warnings,
      count: ctx.warnings.length,
    },
    createdAt: new Date().toISOString(),
  };
}

export function validateDocumentProvenance(
  data: unknown
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Provenance is not an object."] };
  }

  const prov = data as Record<string, unknown>;

  if (!prov.documentType || typeof prov.documentType !== "string") {
    errors.push("Missing or invalid documentType.");
  }
  if (!prov.documentId || typeof prov.documentId !== "string") {
    errors.push("Missing or invalid documentId.");
  }
  if (!prov.lifecycleStage || typeof prov.lifecycleStage !== "string") {
    errors.push("Missing or invalid lifecycleStage.");
  }
  if (!prov.legalEntity || typeof prov.legalEntity !== "object") {
    errors.push("Missing legalEntity block.");
  }
  if (!prov.snapshot || typeof prov.snapshot !== "object") {
    errors.push("Missing snapshot block.");
  }
  if (!prov.renderMode || typeof prov.renderMode !== "string") {
    errors.push("Missing renderMode.");
  }

  return { valid: errors.length === 0, errors };
}

export function summarizeDocumentProvenance(
  prov: DocumentProvenance
): string {
  const lines: string[] = [];

  lines.push(`${prov.documentType} ${prov.documentId.slice(0, 8)}…`);
  lines.push(`Status: ${prov.lifecycleStage}`);

  if (prov.legalEntity.resolvedId) {
    lines.push(`Legal Entity: ${prov.legalEntity.resolvedId.slice(0, 8)}… (${prov.legalEntity.source})`);
  } else {
    lines.push(`Legal Entity: none (${prov.legalEntity.source})`);
  }

  if (prov.template.resolvedName) {
    lines.push(`Template: ${prov.template.resolvedName} (${prov.template.source})`);
  } else {
    lines.push(`Template: none`);
  }

  lines.push(`Snapshot: ${prov.snapshot.present ? "yes" : "no"} (${prov.snapshot.source})`);
  lines.push(`Render: ${prov.renderMode}`);

  if (prov.warnings.count > 0) {
    lines.push(`Warnings (${prov.warnings.count}): ${prov.warnings.items.join(", ")}`);
  }

  return lines.join(" | ");
}
