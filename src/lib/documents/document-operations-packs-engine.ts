/**
 * OPS_OPTIONAL_EXEC_05: Pure helpers for executive, compliance, readiness,
 * and health packs; traceability summarization.
 */

import type { PackDefinition, PackSection, TraceabilityRef } from "./document-operations-packs-types";

export function buildExecutivePack(
  sections: PackSection[],
  titleKey: string = "operationPacks.executivePack"
): PackDefinition {
  return { id: "exec-1", packType: "executive", titleKey, sections };
}

export function buildCompliancePack(
  sections: PackSection[],
  titleKey: string = "operationPacks.compliancePack"
): PackDefinition {
  return { id: "comp-1", packType: "compliance", titleKey, sections };
}

export function buildReadinessPack(
  sections: PackSection[],
  titleKey: string = "operationPacks.readinessPack"
): PackDefinition {
  return { id: "ready-1", packType: "readiness", titleKey, sections };
}

export function buildOperationsHealthPack(
  sections: PackSection[],
  titleKey: string = "operationPacks.healthPack"
): PackDefinition {
  return { id: "health-1", packType: "health", titleKey, sections };
}

export function summarizePackTraceability(pack: PackDefinition): TraceabilityRef[] {
  return pack.sections.map((s) => ({
    sourceType: "section",
    sourceId: s.id,
    label: s.titleKey,
  }));
}
