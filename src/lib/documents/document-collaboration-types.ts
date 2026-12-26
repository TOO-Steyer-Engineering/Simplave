/**
 * P42s: Type contract for internal collaboration comments, mentions, and threads.
 */

export type CollaborationCommentStatus = "active" | "edited" | "archived" | "deleted";

export type CollaborationBodyKind = "plain_text" | "structured";

export type CollaborationMentionKind = "actor" | "role";

export type CollaborationVisibilityScope = "internal" | "team" | "private";

export type CollaborationActionCode = "create" | "reply" | "edit" | "archive" | "delete";

export type CollaborationThreadState = "open" | "resolved" | "inactive";

export type DocumentCollaborationComment = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  parentCommentId: string | null;
  bodyText: string;
  bodyKind: CollaborationBodyKind;
  authorId: string | null;
  authorLabel: string | null;
  mentionedActorRefs: DocumentCollaborationMentionRef[];
  visibilityScope: CollaborationVisibilityScope;
  status: CollaborationCommentStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type DocumentCollaborationMentionRef = {
  kind: CollaborationMentionKind;
  label: string;
  targetId: string | null;
};

export type DocumentCollaborationThread = {
  rootComment: DocumentCollaborationComment;
  replies: DocumentCollaborationComment[];
  state: CollaborationThreadState;
  replyCount: number;
  lastActivityAt: string;
};

export type DocumentCollaborationSummary = {
  totalComments: number;
  totalThreads: number;
  activeComments: number;
  archivedComments: number;
  mentionCount: number;
  lastCommentAt: string | null;
};

export type DocumentCollaborationBuildContext = {
  tenantId: string;
  documentType: string;
  documentId: string;
};

export type DocumentCollaborationMutationInput = {
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  actionCode: CollaborationActionCode;
  bodyText: string;
  bodyKind: CollaborationBodyKind;
  parentCommentId: string | null;
  visibilityScope: CollaborationVisibilityScope;
  authorId: string;
  authorLabel: string;
  mentionedActorRefs: DocumentCollaborationMentionRef[];
};
