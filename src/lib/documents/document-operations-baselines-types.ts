/**
 * P43u: Strict types for baselines, imports, compatibility findings, divergence summaries, distribution domains, and badges.
 */

export type BaselineStatus = "draft" | "published" | "archived";

export type ImportStatus = "draft" | "imported" | "diverged" | "incompatible" | "archived";

export type OperationStandardsBaseline = {
  id: string;
  tenantId: string | null;
  baselineCode: string;
  title: string;
  baselineDomain: string;
  status: BaselineStatus;
  versionLabel: string;
  payload: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationBaselineImport = {
  id: string;
  tenantId: string;
  baselineId: string;
  importDomain: string;
  importStatus: ImportStatus;
  sourceVersionLabel: string;
  localVersionLabel: string | null;
  compatibilitySummary: Record<string, unknown>;
  importedBy: string | null;
  importedAt: string;
  updatedAt: string;
};

export type CompatibilityFindingDto = {
  compatible: boolean;
  findings: string[];
  warnings: string[];
};

export type DivergenceSummaryDto = {
  hasDivergence: boolean;
  divergenceCount: number;
  lastDivergenceAt: string | null;
};

export type BaselineImportStateDto = {
  importId: string;
  status: ImportStatus;
  sourceVersion: string;
  localVersion: string | null;
  compatibilityLabel: string;
};

export type BaselineBadge = "draft" | "published" | "imported" | "diverged" | "incompatible";
