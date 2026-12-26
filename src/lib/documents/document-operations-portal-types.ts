/**
 * P43h: Strict types for portal touchpoints, threads, portal messages, visible statuses, artifact visibility, and portal summaries.
 */

export type PortalTouchpointStatus = "draft" | "active" | "paused" | "expired" | "revoked" | "closed";

export type PortalType = "customer" | "vendor" | "partner" | "other";

export type PortalThreadStatus = "open" | "waiting_external" | "waiting_internal" | "closed";

export type PortalActorType = "internal" | "external" | "system";

export type PortalArtifactType = "evidence" | "request" | "status_snapshot" | "attachment";

export type PortalTouchpoint = {
  id: string;
  tenantId: string;
  documentId: string;
  operationId: string | null;
  portalCode: string;
  portalType: PortalType;
  status: PortalTouchpointStatus;
  visibleStatuses: string[];
  allowedActions: string[];
  expiresAt: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type PortalThread = {
  id: string;
  tenantId: string;
  touchpointId: string;
  threadType: string;
  subject: string | null;
  threadStatus: PortalThreadStatus;
  createdAt: string;
  updatedAt: string;
};

export type PortalMessage = {
  id: string;
  tenantId: string;
  threadId: string;
  actorType: PortalActorType;
  actorLabel: string | null;
  bodyPayload: Record<string, unknown>;
  messageStatus: string;
  createdAt: string;
};

export type PortalArtifact = {
  id: string;
  tenantId: string;
  touchpointId: string;
  artifactType: PortalArtifactType;
  referencePayload: Record<string, unknown>;
  visibilityScope: string;
  createdAt: string;
};

export type PortalSummaryDto = {
  totalTouchpoints: number;
  activeThreads: number;
  lastActivityAt: string | null;
};
