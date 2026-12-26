/**
 * P43s: View models for release cards, package item lists, rollout timelines, and admin summary panels.
 */

import type {
  OperationChangePackage,
  OperationChangePackageItem,
  ReleaseSummaryDto,
  RolloutReadinessDto,
} from "./document-operations-change-types";
import { computeChangeBadge } from "./document-operations-change-engine";

export type ReleaseCardViewModel = {
  id: string;
  packageCode: string;
  title: string;
  status: string;
  badge: string;
  affectedDomains: string[];
  readinessLabel: string;
  activationWindowLabel: string;
};

export type PackageItemListRowViewModel = {
  id: string;
  itemOrder: number;
  itemDomain: string;
  itemReferenceId: string | null;
  intendedChangeType: string;
  validationStatus: string;
};

export type RolloutTimelineViewModel = {
  events: Array<{ eventType: string; actorLabel: string | null; createdAt: string }>;
};

export type AdminSummaryPanelViewModel = {
  activeCount: number;
  scheduledCount: number;
  draftCount: number;
  rolledBackCount: number;
  releaseCards: ReleaseCardViewModel[];
};

export function mapToReleaseCard(
  pkg: OperationChangePackage,
  summary: ReleaseSummaryDto,
  readiness: RolloutReadinessDto
): ReleaseCardViewModel {
  const badge = computeChangeBadge(pkg);
  const win = pkg.activationWindow as Record<string, unknown>;
  const windowLabel =
    win?.start && win?.end
      ? `${String(win.start)} – ${String(win.end)}`
      : "—";
  return {
    id: pkg.id,
    packageCode: pkg.packageCode,
    title: pkg.title,
    status: pkg.status,
    badge,
    affectedDomains: summary.affectedDomains,
    readinessLabel: readiness.ready ? "ready" : readiness.blockers[0] ?? "not_ready",
    activationWindowLabel: windowLabel,
  };
}

export function mapPackageItemToListRow(item: OperationChangePackageItem): PackageItemListRowViewModel {
  return {
    id: item.id,
    itemOrder: item.itemOrder,
    itemDomain: item.itemDomain,
    itemReferenceId: item.itemReferenceId,
    intendedChangeType: item.intendedChangeType,
    validationStatus: item.validationStatus,
  };
}

export function mapToRolloutTimeline(events: Array<{ eventType: string; actorLabel: string | null; createdAt: string }>): RolloutTimelineViewModel {
  return { events: [...events].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) };
}

export function mapToAdminSummaryPanel(
  packages: OperationChangePackage[],
  releaseCards: ReleaseCardViewModel[]
): AdminSummaryPanelViewModel {
  const activeCount = packages.filter((p) => p.status === "active").length;
  const scheduledCount = packages.filter((p) => p.status === "scheduled").length;
  const draftCount = packages.filter((p) => p.status === "draft" || p.status === "review").length;
  const rolledBackCount = packages.filter((p) => p.status === "rolled_back").length;
  return {
    activeCount,
    scheduledCount,
    draftCount,
    rolledBackCount,
    releaseCards,
  };
}
