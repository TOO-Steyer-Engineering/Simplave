import { describe, it, expect } from "vitest";
import { loadDocumentCollaborationComments, createDocumentCollaborationComment, updateDocumentCollaborationComment, deleteOrArchiveDocumentCollaborationComment, summarizeDocumentCollaboration } from "../document-collaboration-comments";
import { extractMentionRefs, buildMentionSuggestions, countMentions } from "../document-collaboration-mentions";
import { buildDocumentCollaborationThreads, countOpenThreads, getLatestThread } from "../document-collaboration-threads";
import { mapCollaborationCommentsToViewModel, mapCollaborationThreadsToViewModel, mapCollaborationSummaryToQueueBadgeModel } from "../document-collaboration-view-model";
import { mapCollaborationEventsToTimelineEntries } from "../document-collaboration-timeline";
import type { DocumentCollaborationComment, DocumentCollaborationSummary } from "../document-collaboration-types";

function makeComment(partial: Partial<DocumentCollaborationComment> = {}): DocumentCollaborationComment {
  return {
    id: "c1", tenantId: "t1", documentType: "receipt", documentId: "d1", workItemKey: null,
    parentCommentId: null, bodyText: "Test comment", bodyKind: "plain_text",
    authorId: "u1", authorLabel: "Alice", mentionedActorRefs: [],
    visibilityScope: "internal", status: "active", createdAt: "2026-01-01T10:00:00Z",
    updatedAt: "2026-01-01T10:00:00Z", deletedAt: null, ...partial,
  };
}

describe("loadDocumentCollaborationComments", () => {
  it("filters out deleted comments and sorts by created_at", () => {
    const comments = [
      makeComment({ id: "c2", createdAt: "2026-01-02T10:00:00Z" }),
      makeComment({ id: "c1", createdAt: "2026-01-01T10:00:00Z" }),
      makeComment({ id: "c3", status: "deleted" }),
    ];
    const result = loadDocumentCollaborationComments(comments);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe("c1");
  });
});

describe("createDocumentCollaborationComment", () => {
  it("creates a new comment with active status", () => {
    const c = createDocumentCollaborationComment({
      tenantId: "t1", documentType: "receipt", documentId: "d1", workItemKey: null,
      parentCommentId: null, bodyText: "Hello", bodyKind: "plain_text",
      authorId: "u1", authorLabel: "Alice", mentionedActorRefs: [], visibilityScope: "internal",
    });
    expect(c.status).toBe("active");
    expect(c.bodyText).toBe("Hello");
  });
});

describe("updateDocumentCollaborationComment", () => {
  it("updates body and marks as edited", () => {
    const c = makeComment();
    const updated = updateDocumentCollaborationComment(c, "Updated body");
    expect(updated.bodyText).toBe("Updated body");
    expect(updated.status).toBe("edited");
  });
});

describe("deleteOrArchiveDocumentCollaborationComment", () => {
  it("archives a comment", () => {
    const c = makeComment();
    const archived = deleteOrArchiveDocumentCollaborationComment(c, "archive");
    expect(archived.status).toBe("archived");
  });
  it("deletes a comment", () => {
    const c = makeComment();
    const deleted = deleteOrArchiveDocumentCollaborationComment(c, "delete");
    expect(deleted.status).toBe("deleted");
    expect(deleted.deletedAt).not.toBeNull();
  });
});

describe("summarizeDocumentCollaboration", () => {
  it("summarizes correctly", () => {
    const comments = [makeComment(), makeComment({ id: "c2", parentCommentId: "c1" }), makeComment({ id: "c3", status: "archived" })];
    const s = summarizeDocumentCollaboration(comments);
    expect(s.totalComments).toBe(3);
    expect(s.totalThreads).toBe(2);
    expect(s.activeComments).toBe(2);
    expect(s.archivedComments).toBe(1);
  });
});

describe("extractMentionRefs", () => {
  it("extracts actor mentions", () => {
    const refs = extractMentionRefs("Hey @Alice, check this");
    expect(refs).toHaveLength(1);
    expect(refs[0].kind).toBe("actor");
    expect(refs[0].label).toBe("Alice");
  });
  it("extracts role mentions", () => {
    const refs = extractMentionRefs("@owner please review");
    expect(refs).toHaveLength(1);
    expect(refs[0].kind).toBe("role");
  });
  it("deduplicates", () => {
    const refs = extractMentionRefs("@Alice @Alice again");
    expect(refs).toHaveLength(1);
  });
});

describe("buildMentionSuggestions", () => {
  it("builds suggestions from effective roles", () => {
    const suggestions = buildMentionSuggestions([{ role: "owner", actor: "Alice" }, { role: "reviewer", actor: null }]);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].label).toBe("owner");
  });
});

describe("countMentions", () => {
  it("counts total mentions", () => {
    const comments = [{ mentionedActorRefs: [{ kind: "actor" as const, label: "A", targetId: null }] }, { mentionedActorRefs: [] }];
    expect(countMentions(comments)).toBe(1);
  });
});

describe("buildDocumentCollaborationThreads", () => {
  it("groups root and replies into threads", () => {
    const comments = [
      makeComment({ id: "root1" }),
      makeComment({ id: "reply1", parentCommentId: "root1", createdAt: "2026-01-01T11:00:00Z" }),
      makeComment({ id: "root2", createdAt: "2026-01-02T10:00:00Z" }),
    ];
    const threads = buildDocumentCollaborationThreads(comments);
    expect(threads).toHaveLength(2);
    const root1Thread = threads.find((t) => t.rootComment.id === "root1");
    expect(root1Thread!.replies).toHaveLength(1);
    expect(root1Thread!.replyCount).toBe(1);
  });
  it("excludes deleted comments", () => {
    const comments = [makeComment(), makeComment({ id: "c2", status: "deleted" })];
    const threads = buildDocumentCollaborationThreads(comments);
    expect(threads).toHaveLength(1);
  });
});

describe("countOpenThreads", () => {
  it("counts open threads", () => {
    const comments = [makeComment(), makeComment({ id: "c2", status: "archived" })];
    const threads = buildDocumentCollaborationThreads(comments);
    expect(countOpenThreads(threads)).toBe(1);
  });
});

describe("mapCollaborationCommentsToViewModel", () => {
  it("maps to view models", () => {
    const vms = mapCollaborationCommentsToViewModel([makeComment(), makeComment({ id: "c2", parentCommentId: "c1" })]);
    expect(vms).toHaveLength(2);
    expect(vms[1].isReply).toBe(true);
  });
});

describe("mapCollaborationThreadsToViewModel", () => {
  it("maps threads to view models", () => {
    const comments = [makeComment(), makeComment({ id: "r1", parentCommentId: "c1" })];
    const threads = buildDocumentCollaborationThreads(comments);
    const vms = mapCollaborationThreadsToViewModel(threads);
    expect(vms).toHaveLength(1);
    expect(vms[0].replyCount).toBe(1);
  });
});

describe("mapCollaborationSummaryToQueueBadgeModel", () => {
  it("returns info for active comments", () => {
    const s: DocumentCollaborationSummary = { totalComments: 3, totalThreads: 1, activeComments: 2, archivedComments: 1, mentionCount: 0, lastCommentAt: "2026-01-01T10:00:00Z" };
    const badge = mapCollaborationSummaryToQueueBadgeModel(s);
    expect(badge.severity).toBe("info");
    expect(badge.count).toBe(2);
  });
  it("returns ok for no comments", () => {
    const s: DocumentCollaborationSummary = { totalComments: 0, totalThreads: 0, activeComments: 0, archivedComments: 0, mentionCount: 0, lastCommentAt: null };
    const badge = mapCollaborationSummaryToQueueBadgeModel(s);
    expect(badge.severity).toBe("ok");
  });
});

describe("mapCollaborationEventsToTimelineEntries", () => {
  it("produces timeline entries", () => {
    const entries = mapCollaborationEventsToTimelineEntries([makeComment()]);
    expect(entries).toHaveLength(1);
    expect(entries[0].eventKind).toBe("decision_made");
    expect(entries[0].titleKey).toBe("documentCollaboration.commentAdded");
  });
  it("marks replies differently", () => {
    const entries = mapCollaborationEventsToTimelineEntries([makeComment({ id: "r1", parentCommentId: "c1" })]);
    expect(entries[0].titleKey).toBe("documentCollaboration.replyAdded");
  });
});

describe("integration: comment -> reply -> archive", () => {
  it("flows through the full lifecycle", () => {
    const root = makeComment({ id: "root1" });
    const reply = makeComment({ id: "reply1", parentCommentId: "root1", createdAt: "2026-01-01T11:00:00Z" });
    
    let comments = [root, reply];
    let threads = buildDocumentCollaborationThreads(comments);
    expect(threads).toHaveLength(1);
    expect(threads[0].replyCount).toBe(1);
    expect(threads[0].state).toBe("open");

    const archivedRoot = deleteOrArchiveDocumentCollaborationComment(root, "archive");
    const archivedReply = deleteOrArchiveDocumentCollaborationComment(reply, "archive");
    comments = [archivedRoot, archivedReply];
    threads = buildDocumentCollaborationThreads(comments);
    expect(threads[0].state).toBe("resolved");

    const summary = summarizeDocumentCollaboration(comments);
    expect(summary.archivedComments).toBe(2);
    expect(summary.activeComments).toBe(0);
  });
});
