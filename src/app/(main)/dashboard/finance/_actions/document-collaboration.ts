"use server";

import type { DocumentCollaborationMutationInput, DocumentCollaborationComment, DocumentCollaborationSummary } from "@/lib/documents/document-collaboration-types";
import { createDocumentCollaborationComment, updateDocumentCollaborationComment, deleteOrArchiveDocumentCollaborationComment, summarizeDocumentCollaboration } from "@/lib/documents/document-collaboration-comments";
import { extractMentionRefs } from "@/lib/documents/document-collaboration-mentions";
import { buildDocumentCollaborationThreads } from "@/lib/documents/document-collaboration-threads";
import { mapCollaborationCommentsToViewModel, mapCollaborationThreadsToViewModel, mapCollaborationSummaryToQueueBadgeModel } from "@/lib/documents/document-collaboration-view-model";

export async function createDocumentComment(input: DocumentCollaborationMutationInput): Promise<{ success: boolean; error?: string }> {
  const mentions = extractMentionRefs(input.bodyText);
  const _newComment = createDocumentCollaborationComment({
    tenantId: input.tenantId, documentType: input.documentType, documentId: input.documentId,
    workItemKey: input.workItemKey, parentCommentId: null, bodyText: input.bodyText,
    bodyKind: input.bodyKind, authorId: input.authorId, authorLabel: input.authorLabel,
    mentionedActorRefs: [...input.mentionedActorRefs, ...mentions], visibilityScope: input.visibilityScope,
  });
  return { success: true };
}

export async function replyToDocumentComment(input: DocumentCollaborationMutationInput): Promise<{ success: boolean; error?: string }> {
  if (!input.parentCommentId) return { success: false, error: "parent_comment_required" };
  const mentions = extractMentionRefs(input.bodyText);
  const _newComment = createDocumentCollaborationComment({
    tenantId: input.tenantId, documentType: input.documentType, documentId: input.documentId,
    workItemKey: input.workItemKey, parentCommentId: input.parentCommentId, bodyText: input.bodyText,
    bodyKind: input.bodyKind, authorId: input.authorId, authorLabel: input.authorLabel,
    mentionedActorRefs: [...input.mentionedActorRefs, ...mentions], visibilityScope: input.visibilityScope,
  });
  return { success: true };
}

export async function updateDocumentComment(commentId: string, newBody: string): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function archiveDocumentComment(commentId: string): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function loadDocumentCollaborationSummary(
  tenantId: string, documentType: string, documentId: string
): Promise<{
  summary: DocumentCollaborationSummary;
  commentsVm: ReturnType<typeof mapCollaborationCommentsToViewModel>;
  threadsVm: ReturnType<typeof mapCollaborationThreadsToViewModel>;
}> {
  const comments: DocumentCollaborationComment[] = [];
  const summary = summarizeDocumentCollaboration(comments);
  const threads = buildDocumentCollaborationThreads(comments);
  return {
    summary,
    commentsVm: mapCollaborationCommentsToViewModel(comments),
    threadsVm: mapCollaborationThreadsToViewModel(threads),
  };
}
