/**
 * P42s: Renderer-neutral view models for collaboration comments and threads.
 */

import type { DocumentCollaborationComment, DocumentCollaborationThread, DocumentCollaborationSummary } from "./document-collaboration-types";

export type CollaborationCommentViewModel = {
  id: string;
  bodyText: string;
  authorLabel: string | null;
  status: string;
  mentionCount: number;
  createdAt: string;
  isReply: boolean;
  visibilityScope: string;
};

export type CollaborationThreadViewModel = {
  rootComment: CollaborationCommentViewModel;
  replies: CollaborationCommentViewModel[];
  state: string;
  replyCount: number;
  lastActivityAt: string;
};

export type CollaborationSummaryViewModel = {
  totalComments: number;
  totalThreads: number;
  activeComments: number;
  mentionCount: number;
  lastCommentAt: string | null;
  hasActivity: boolean;
};

export function mapCollaborationCommentsToViewModel(comments: DocumentCollaborationComment[]): CollaborationCommentViewModel[] {
  return comments.filter((c) => c.status !== "deleted").map((c) => ({
    id: c.id,
    bodyText: c.bodyText,
    authorLabel: c.authorLabel,
    status: c.status,
    mentionCount: c.mentionedActorRefs.length,
    createdAt: c.createdAt,
    isReply: !!c.parentCommentId,
    visibilityScope: c.visibilityScope,
  }));
}

export function mapCollaborationThreadsToViewModel(threads: DocumentCollaborationThread[]): CollaborationThreadViewModel[] {
  return threads.map((t) => ({
    rootComment: mapSingleCommentToVm(t.rootComment),
    replies: t.replies.map(mapSingleCommentToVm),
    state: t.state,
    replyCount: t.replyCount,
    lastActivityAt: t.lastActivityAt,
  }));
}

function mapSingleCommentToVm(c: DocumentCollaborationComment): CollaborationCommentViewModel {
  return {
    id: c.id, bodyText: c.bodyText, authorLabel: c.authorLabel, status: c.status,
    mentionCount: c.mentionedActorRefs.length, createdAt: c.createdAt,
    isReply: !!c.parentCommentId, visibilityScope: c.visibilityScope,
  };
}

export function mapCollaborationSummaryToQueueBadgeModel(summary: DocumentCollaborationSummary): { label: string; count: number; severity: "info" | "ok" } {
  if (summary.activeComments > 0) return { label: "active_comments", count: summary.activeComments, severity: "info" };
  return { label: "no_comments", count: 0, severity: "ok" };
}
