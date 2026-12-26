import { describe, it, expect } from "vitest";
import {
  resolveApplicableResolutionPatterns,
  rankResolutionPatterns,
  summarizeKnowledgeCoverage,
  buildGuidanceRecommendationSet,
  computeGuidanceBadge,
} from "../document-operations-knowledge-engine";
import {
  deriveLessonFromReviewSession,
  deriveLessonFromIncident,
  deriveLessonFromEscalation,
  groupLessonsByRootCause,
} from "../document-operations-learning";
import type {
  ResolutionPattern,
  KnowledgeContext,
  LessonLearned,
} from "../document-operations-knowledge-types";

function makePattern(partial: Partial<ResolutionPattern> = {}): ResolutionPattern {
  return {
    id: "p1",
    tenantId: "t1",
    code: "PAT-001",
    title: "Test Pattern",
    status: "active",
    documentTypeFilter: null,
    operationTypeFilter: null,
    severityFilter: null,
    complianceFilter: null,
    contextFilter: null,
    summary: "Test summary",
    guidanceMarkdown: null,
    guidancePayload: {},
    linkedPlaybookId: null,
    linkedReviewActionId: null,
    ...partial,
  };
}

function makeContext(partial: Partial<KnowledgeContext> = {}): KnowledgeContext {
  return {
    documentType: "invoice",
    documentId: "inv-1",
    operationType: null,
    severity: null,
    complianceRisk: null,
    ...partial,
  };
}

function makeLesson(partial: Partial<LessonLearned> = {}): LessonLearned {
  return {
    id: "l1",
    tenantId: "t1",
    sourceType: "review",
    sourceReferenceId: "ref1",
    title: "Test Lesson",
    summary: null,
    rootCauseCategory: null,
    impactLevel: null,
    recommendationSummary: null,
    status: "draft",
    createdAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

describe("document-operations-knowledge-engine", () => {
  describe("resolveApplicableResolutionPatterns", () => {
    it("filters out draft and archived patterns", () => {
      const patterns = [
        makePattern({ id: "a", status: "active" }),
        makePattern({ id: "b", status: "draft" }),
        makePattern({ id: "c", status: "archived" }),
      ];
      const ctx = makeContext();
      const out = resolveApplicableResolutionPatterns(patterns, ctx);
      expect(out).toHaveLength(1);
      expect(out[0]!.status).toBe("active");
    });

    it("filters by documentType when set", () => {
      const patterns = [
        makePattern({ id: "a", documentTypeFilter: "invoice" }),
        makePattern({ id: "b", documentTypeFilter: "order" }),
      ];
      const ctx = makeContext({ documentType: "invoice" });
      const out = resolveApplicableResolutionPatterns(patterns, ctx);
      expect(out).toHaveLength(1);
      expect(out[0]!.documentTypeFilter).toBe("invoice");
    });

    it("includes patterns with null documentTypeFilter", () => {
      const patterns = [makePattern({ documentTypeFilter: null })];
      const ctx = makeContext();
      const out = resolveApplicableResolutionPatterns(patterns, ctx);
      expect(out).toHaveLength(1);
    });
  });

  describe("rankResolutionPatterns", () => {
    it("ranks by match score", () => {
      const patterns = [
        makePattern({ id: "a", documentTypeFilter: "invoice", severityFilter: "high" }),
        makePattern({ id: "b", documentTypeFilter: null }),
      ];
      const ctx = makeContext({ documentType: "invoice", severity: "high" });
      const out = rankResolutionPatterns(patterns, ctx);
      expect(out[0]!.id).toBe("a");
    });
  });

  describe("summarizeKnowledgeCoverage", () => {
    it("counts active patterns by document type", () => {
      const patterns = [
        makePattern({ status: "active", documentTypeFilter: "invoice" }),
        makePattern({ status: "active", documentTypeFilter: "invoice" }),
        makePattern({ status: "active", documentTypeFilter: null }),
      ];
      const out = summarizeKnowledgeCoverage(patterns);
      expect(out.total).toBe(3);
      expect(out.active).toBe(3);
      expect(out.byDocumentType["invoice"]).toBe(2);
      expect(out.byDocumentType["_any"]).toBe(1);
    });
  });

  describe("buildGuidanceRecommendationSet", () => {
    it("returns limited recommendations", () => {
      const patterns = [
        makePattern({ id: "a" }),
        makePattern({ id: "b" }),
        makePattern({ id: "c" }),
        makePattern({ id: "d" }),
        makePattern({ id: "e" }),
      ];
      const ctx = makeContext();
      const out = buildGuidanceRecommendationSet(patterns, ctx, 2);
      expect(out).toHaveLength(2);
      expect(out[0]!.rank).toBe(1);
      expect(out[1]!.rank).toBe(2);
    });
  });

  describe("computeGuidanceBadge", () => {
    it("returns none for 0", () => expect(computeGuidanceBadge(0)).toBe("none"));
    it("returns low for 1-2", () => expect(computeGuidanceBadge(2)).toBe("low"));
    it("returns medium for 3-4", () => expect(computeGuidanceBadge(4)).toBe("medium"));
    it("returns high for 5+", () => expect(computeGuidanceBadge(5)).toBe("high"));
  });
});

describe("document-operations-learning", () => {
  describe("deriveLessonFromReviewSession", () => {
    it("produces lesson with correct structure", () => {
      const input = {
        id: "r1",
        documentType: "invoice",
        documentId: "inv-1",
        findings: [
          { severity: "critical", category: "tax" },
          { severity: "low", category: "format" },
        ],
      };
      const out = deriveLessonFromReviewSession(input);
      expect(out.sourceType).toBe("review");
      expect(out.sourceReferenceId).toBe("r1");
      expect(out.title).toContain("invoice/inv-1");
      expect(out.summary).toContain("2 finding(s)");
      expect(out.rootCauseCategory).toBe("tax");
      expect(out.impactLevel).toBe("high");
    });
  });

  describe("deriveLessonFromIncident", () => {
    it("produces lesson from incident input", () => {
      const input = {
        id: "i1",
        documentType: "invoice",
        documentId: "inv-1",
        title: "Duplicate invoice",
        severity: "critical",
      };
      const out = deriveLessonFromIncident(input);
      expect(out.sourceType).toBe("incident");
      expect(out.title).toBe("Duplicate invoice");
      expect(out.impactLevel).toBe("high");
    });
  });

  describe("deriveLessonFromEscalation", () => {
    it("produces lesson with level-based impact", () => {
      const input = {
        id: "e1",
        documentType: "invoice",
        documentId: "inv-1",
        level: 3,
        reason: "SLA breach",
      };
      const out = deriveLessonFromEscalation(input);
      expect(out.sourceType).toBe("escalation");
      expect(out.title).toContain("L3");
      expect(out.summary).toBe("SLA breach");
      expect(out.impactLevel).toBe("high");
    });
  });

  describe("groupLessonsByRootCause", () => {
    it("groups by rootCauseCategory", () => {
      const lessons = [
        makeLesson({ id: "a", rootCauseCategory: "tax" }),
        makeLesson({ id: "b", rootCauseCategory: "tax" }),
        makeLesson({ id: "c", rootCauseCategory: null }),
      ];
      const map = groupLessonsByRootCause(lessons);
      expect(map.get("tax")).toHaveLength(2);
      expect(map.get("_uncategorized")).toHaveLength(1);
    });
  });
});
