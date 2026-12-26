/**
 * P43h: Pure helpers for portal access, visible status, allowed actions, thread state, badge, and expiry.
 */

import type { PortalTouchpoint, PortalThread, PortalArtifact } from "./document-operations-portal-types";

export function canAccessPortalTouchpoint(touchpoint: PortalTouchpoint | null): boolean {
  if (!touchpoint) return false;
  if (touchpoint.status === "draft" || touchpoint.status === "revoked" || touchpoint.status === "closed") return false;
  return !isPortalTouchpointExpired(touchpoint);
}

export function resolveVisiblePortalStatuses(touchpoint: PortalTouchpoint): string[] {
  const raw = touchpoint.visibleStatuses ?? [];
  return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string") : [];
}

export function resolveAllowedPortalActions(touchpoint: PortalTouchpoint): string[] {
  const raw = touchpoint.allowedActions ?? [];
  return Array.isArray(raw) ? raw.filter((a): a is string => typeof a === "string") : [];
}

export type PortalThreadState = "open" | "waiting_external" | "waiting_internal" | "closed";

export function computePortalThreadState(thread: PortalThread): PortalThreadState {
  return thread.threadStatus;
}

export type PortalTouchpointBadge = "active" | "paused" | "expired" | "revoked" | "closed";

export function computePortalTouchpointBadge(touchpoint: PortalTouchpoint): PortalTouchpointBadge {
  if (touchpoint.status === "revoked") return "revoked";
  if (touchpoint.status === "closed") return "closed";
  if (isPortalTouchpointExpired(touchpoint)) return "expired";
  if (touchpoint.status === "paused") return "paused";
  return "active";
}

export function isPortalTouchpointExpired(touchpoint: PortalTouchpoint): boolean {
  if (touchpoint.status === "expired") return true;
  if (!touchpoint.expiresAt) return false;
  return new Date(touchpoint.expiresAt) < new Date();
}
