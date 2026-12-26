/**
 * P42s: Comment CRUD and summary helpers.
 */

import type { DocumentCollaborationComment, DocumentCollaborationSummary, CollaborationCommentStatus } from "./document-collaboration-types";

export function loadDocumentCollaborationComments(comments: DocumentCollaborationComment[]): DocumentCollaborationComment[] {
  return comments.filter((c) => c.status !== "deleted").sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function createDocumentCollaborationComment(
  partial: Omit<DocumentCollaborationComment, "id" | "createdAt" | "updatedAt" | "deletedAt" | "status">
): Omit<DocumentCollaborationComment, "id"> {
  const now = new Date().toISOString();
  return { ...partial, status: "active", createdAt: now, updatedAt: now, deletedAt: null };
}

export function updateDocumentCollaborationComment(comment: DocumentCollaborationComment, newBody: string): DocumentCollaborationComment {
  return { ...comment, bodyText: newBody, status: "edited", updatedAt: new Date().toISOString() };
}

export function deleteOrArchiveDocumentCollaborationComment(comment: DocumentCollaborationComment, mode: "archive" | "delete"): DocumentCollaborationComment {
  const now = new Date().toISOString();
  if (mode === "delete") return { ...comment, status: "deleted", deletedAt: now, updatedAt: now };
  return { ...comment, status: "archived", updatedAt: now };
}

export function summarizeDocumentCollaboration(comments: DocumentCollaborationComment[]): DocumentCollaborationSummary {
  const visible = comments.filter((c) => c.status !== "deleted");
  const active = visible.filter((c) => c.status === "active" || c.status === "edited");
  const archived = visible.filter((c) => c.status === "archived");
  const rootComments = visible.filter((c) => !c.parentCommentId);
  const mentions = visible.reduce((sum, c) => sum + c.mentionedActorRefs.length, 0);
  const sorted = [...visible].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return {
    totalComments: visible.length,
    totalThreads: rootComments.length,
    activeComments: active.length,
    archivedComments: archived.length,
    mentionCount: mentions,
    lastCommentAt: sorted[0]?.createdAt ?? null,
  };
}
