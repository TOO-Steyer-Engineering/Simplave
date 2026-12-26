/**
 * P42s: Thread building and state resolution.
 */

import type { DocumentCollaborationComment, DocumentCollaborationThread, CollaborationThreadState } from "./document-collaboration-types";

export function buildDocumentCollaborationThreads(comments: DocumentCollaborationComment[]): DocumentCollaborationThread[] {
  const visible = comments.filter((c) => c.status !== "deleted");
  const roots = visible.filter((c) => !c.parentCommentId);
  const childMap = new Map<string, DocumentCollaborationComment[]>();
  for (const c of visible) {
    if (c.parentCommentId) {
      const arr = childMap.get(c.parentCommentId) ?? [];
      arr.push(c);
      childMap.set(c.parentCommentId, arr);
    }
  }

  return roots.map((root) => {
    const replies = (childMap.get(root.id) ?? []).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const allInThread = [root, ...replies];
    const lastActivityAt = allInThread.reduce((latest, c) => (c.createdAt > latest ? c.createdAt : latest), root.createdAt);
    const state = resolveThreadState(allInThread);
    return { rootComment: root, replies, state, replyCount: replies.length, lastActivityAt };
  }).sort((a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime());
}

function resolveThreadState(comments: DocumentCollaborationComment[]): CollaborationThreadState {
  if (comments.every((c) => c.status === "archived")) return "resolved";
  if (comments.some((c) => c.status === "active" || c.status === "edited")) return "open";
  return "inactive";
}

export function countOpenThreads(threads: DocumentCollaborationThread[]): number {
  return threads.filter((t) => t.state === "open").length;
}

export function getLatestThread(threads: DocumentCollaborationThread[]): DocumentCollaborationThread | null {
  return threads[0] ?? null;
}
