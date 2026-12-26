/**
 * P43h: Map portal-opened/thread-updated/evidence-shared/request-answered events into the standard timeline shape.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { PortalMessage, PortalArtifact } from "./document-operations-portal-types";

const PORTAL_EVENT_MAP: Record<string, string> = {
  portal_opened: "operationPortal.timeline.portal_opened",
  thread_updated: "operationPortal.timeline.thread_updated",
  evidence_shared: "operationPortal.timeline.evidence_shared",
  request_answered: "operationPortal.timeline.request_answered",
};

export function mapPortalMessageToTimelineEntry(msg: PortalMessage): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = PORTAL_EVENT_MAP.thread_updated ?? "operationPortal.timeline.thread_updated";
  return {
    occurredAt: msg.createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey,
    descriptionKey: msg.actorLabel ?? null,
    severity: "info",
    outcome: "executed",
    actorLabel: msg.actorLabel,
    actorKind: msg.actorType === "internal" || msg.actorType === "external" ? "user" : "system",
    reasonCodes: [],
    metadata: { actorType: msg.actorType },
    sortKey: msg.createdAt,
  };
}

export function mapPortalArtifactToTimelineEntry(artifact: PortalArtifact): Omit<DocumentTimelineEvent, "id"> {
  const key = `operationPortal.timeline.${artifact.artifactType}_shared`;
  return {
    occurredAt: artifact.createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey: key,
    descriptionKey: null,
    severity: "info",
    outcome: "executed",
    actorLabel: null,
    actorKind: "system",
    reasonCodes: [],
    metadata: { artifactType: artifact.artifactType },
    sortKey: artifact.createdAt,
  };
}
