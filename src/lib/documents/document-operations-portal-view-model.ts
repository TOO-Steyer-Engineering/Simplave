/**
 * P43h: View models for portal cards, thread summaries, activity previews, and visibility banners.
 */

import type { PortalTouchpoint, PortalThread } from "./document-operations-portal-types";
import { computePortalTouchpointBadge, isPortalTouchpointExpired } from "./document-operations-portal-engine";

export type PortalCardViewModel = {
  id: string;
  portalCode: string;
  portalType: string;
  status: string;
  badge: "active" | "paused" | "expired" | "revoked" | "closed";
  visibleStatusCount: number;
  expiresAt: string | null;
  createdAt: string;
};

export type PortalThreadSummaryViewModel = {
  id: string;
  subject: string | null;
  threadStatus: string;
  updatedAt: string;
};

export type PortalActivityPreviewViewModel = {
  lastActivityAt: string | null;
  threadCount: number;
};

export function mapTouchpointToCardViewModel(touchpoint: PortalTouchpoint): PortalCardViewModel {
  const badge = computePortalTouchpointBadge(touchpoint);
  const visibleStatuses = touchpoint.visibleStatuses ?? [];
  return {
    id: touchpoint.id,
    portalCode: touchpoint.portalCode,
    portalType: touchpoint.portalType,
    status: touchpoint.status,
    badge,
    visibleStatusCount: Array.isArray(visibleStatuses) ? visibleStatuses.length : 0,
    expiresAt: touchpoint.expiresAt,
    createdAt: touchpoint.createdAt,
  };
}

export function mapThreadToSummaryViewModel(thread: PortalThread): PortalThreadSummaryViewModel {
  return {
    id: thread.id,
    subject: thread.subject,
    threadStatus: thread.threadStatus,
    updatedAt: thread.updatedAt,
  };
}
