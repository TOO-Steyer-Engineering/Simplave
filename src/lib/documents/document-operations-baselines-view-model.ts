/**
 * P43u: View models for baseline library rows, import cards, divergence banners, and admin summaries.
 */

import type {
  OperationStandardsBaseline,
  OperationBaselineImport,
  BaselineImportStateDto,
} from "./document-operations-baselines-types";
import { summarizeBaselineImportState, computeBaselineBadge } from "./document-operations-baselines-engine";

export type BaselineLibraryRowViewModel = {
  id: string;
  baselineCode: string;
  title: string;
  domain: string;
  version: string;
  status: string;
  badge: string;
};

export type ImportCardViewModel = {
  id: string;
  baselineCode: string;
  title: string;
  sourceVersion: string;
  localVersion: string | null;
  status: string;
  compatibilityLabel: string;
};

export type DivergenceBannerViewModel = {
  hasDivergence: boolean;
  importCount: number;
  message: string;
};

export type AdminBaselineSummaryViewModel = {
  publishedCount: number;
  importCount: number;
  divergedCount: number;
};

export function mapToBaselineLibraryRow(
  baseline: OperationStandardsBaseline
): BaselineLibraryRowViewModel {
  const badge = computeBaselineBadge(baseline);
  return {
    id: baseline.id,
    baselineCode: baseline.baselineCode,
    title: baseline.title,
    domain: baseline.baselineDomain,
    version: baseline.versionLabel,
    status: baseline.status,
    badge,
  };
}

export function mapToImportCard(
  importRecord: OperationBaselineImport,
  baseline: OperationStandardsBaseline
): ImportCardViewModel {
  const state = summarizeBaselineImportState(importRecord);
  return {
    id: importRecord.id,
    baselineCode: baseline.baselineCode,
    title: baseline.title,
    sourceVersion: state.sourceVersion,
    localVersion: state.localVersion,
    status: state.status,
    compatibilityLabel: state.compatibilityLabel,
  };
}

export function mapToDivergenceBanner(
  imports: OperationBaselineImport[]
): DivergenceBannerViewModel {
  const diverged = imports.filter((i) => i.importStatus === "diverged");
  return {
    hasDivergence: diverged.length > 0,
    importCount: imports.length,
    message: diverged.length > 0 ? `${diverged.length} import(s) have diverged` : "No divergence",
  };
}
