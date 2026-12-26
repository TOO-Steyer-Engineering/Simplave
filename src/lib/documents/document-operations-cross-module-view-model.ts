/**
 * P43x: View models for workspace cards, case-group summaries, executive context slices, and fallback banners.
 */

import type {
  OperationCrossModuleLink,
  CrossModuleIntegrationSummaryDto,
} from "./document-operations-cross-module-types";
import { computeCrossModuleBadge } from "./document-operations-cross-module-engine";

export type WorkspaceContextCardViewModel = {
  projectLabel: string | null;
  hrLabel: string | null;
  financeLabel: string | null;
  badge: string;
  gapCount: number;
};

export type CrossModuleLinkRowViewModel = {
  id: string;
  linkType: string;
  externalReferenceId: string;
  externalReferenceCode: string | null;
  status: string;
  summaryLabel: string;
};

export type FallbackBannerViewModel = {
  hasGaps: boolean;
  message: string | null;
  gapLabels: string[];
};

export function mapToWorkspaceContextCard(summary: CrossModuleIntegrationSummaryDto): WorkspaceContextCardViewModel {
  const badge = computeCrossModuleBadge(summary);
  const projectLabel = summary.projectContext?.title ?? summary.projectContext?.projectCode ?? null;
  const hrLabel = summary.hrContext?.name ?? summary.hrContext?.resourceCode ?? null;
  const financeLabel = summary.financeContext?.summary ?? summary.financeContext?.referenceCode ?? null;
  return {
    projectLabel,
    hrLabel,
    financeLabel,
    badge,
    gapCount: summary.gaps.length,
  };
}

export function mapToCrossModuleLinkRow(link: OperationCrossModuleLink): CrossModuleLinkRowViewModel {
  const summary = link.summaryPayload as Record<string, unknown>;
  const summaryLabel = (summary?.title as string) ?? (summary?.name as string) ?? (summary?.summary as string) ?? link.externalReferenceCode ?? link.externalReferenceId;
  return {
    id: link.id,
    linkType: link.linkType,
    externalReferenceId: link.externalReferenceId,
    externalReferenceCode: link.externalReferenceCode,
    status: link.status,
    summaryLabel: String(summaryLabel),
  };
}

export function mapToFallbackBanner(summary: CrossModuleIntegrationSummaryDto): FallbackBannerViewModel {
  return {
    hasGaps: summary.gaps.length > 0,
    message: summary.fallbackMessage,
    gapLabels: summary.gaps,
  };
}
