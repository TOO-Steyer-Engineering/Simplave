/**
 * OPS_OPTIONAL_EXEC_05: Strict types for pack definitions, pack sections,
 * summary references, and export-ready DTOs.
 */

export type PackType = "executive" | "compliance" | "readiness" | "health";

export type PackSection = {
  id: string;
  titleKey: string;
  sourceRef: string;
  summaryPayload: Record<string, unknown>;
};

export type PackDefinition = {
  id: string;
  packType: PackType;
  titleKey: string;
  sections: PackSection[];
};

export type TraceabilityRef = {
  sourceType: string;
  sourceId: string;
  label: string;
};
