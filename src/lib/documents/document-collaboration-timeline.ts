/**
 * P42s: Timeline adapter for collaboration events. Produces summarized entries for the P42i timeline.
 */

import type { DocumentCollaborationComment } from "./document-collaboration-types";
import type { DocumentTimelineEvent } from "./document-timeline-types";

export function mapCollaborationEventsToTimelineEntries(comments: DocumentCollaborationComment[]): DocumentTimelineEvent[] {
  const visible = comments.filter((c) => c.status !== "deleted");
  return visible.map((c) => ({
    id: `collab-${c.id}`,
    occurredAt: c.createdAt,
    eventKind: "decision_made" as const,
    source: "user_action" as const,
    titleKey: c.parentCommentId ? "documentCollaboration.replyAdded" : "documentCollaboration.commentAdded",
    descriptionKey: c.mentionedActorRefs.length > 0 ? "documentCollaboration.hasMentions" : null,
    severity: "info" as const,
    outcome: "executed" as const,
    actorLabel: c.authorLabel ?? null,
    actorKind: "user" as const,
    reasonCodes: [c.parentCommentId ? "reply" : "comment"],
    metadata: { commentId: c.id, bodyKind: c.bodyKind, visibilityScope: c.visibilityScope },
    sortKey: c.createdAt,
  }));
}
