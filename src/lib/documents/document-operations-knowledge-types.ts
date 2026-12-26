/**
 * P43c: Strict types for resolution patterns, lessons learned, guidance links, recommendations, and feedback.
 */

export type ResolutionPatternStatus = "draft" | "active" | "archived";

export type ResolutionPattern = {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  status: ResolutionPatternStatus;
  documentTypeFilter: string | null;
  operationTypeFilter: string | null;
  severityFilter: string | null;
  complianceFilter: string | null;
  contextFilter: string | null;
  summary: string | null;
  guidanceMarkdown: string | null;
  guidancePayload: Record<string, unknown>;
  linkedPlaybookId: string | null;
  linkedReviewActionId: string | null;
};

export type LessonSourceType = "review" | "incident" | "escalation" | "playbook" | "other";

export type LessonLearned = {
  id: string;
  tenantId: string;
  sourceType: LessonSourceType;
  sourceReferenceId: string | null;
  title: string;
  summary: string | null;
  rootCauseCategory: string | null;
  impactLevel: string | null;
  recommendationSummary: string | null;
  status: string;
  createdAt: string;
};

export type GuidanceLink = {
  id: string;
  patternId: string;
  targetType: string;
  targetReferenceId: string;
  linkReason: string | null;
};

export type GuidanceRecommendation = {
  patternId: string;
  patternCode: string;
  patternTitle: string;
  summary: string | null;
  rank: number;
  matchScore: number;
};

export type GuidanceFeedbackSummary = {
  patternId: string;
  totalRatings: number;
  avgUsefulness: number;
  appliedCount: number;
};

export type KnowledgeContext = {
  documentType: string;
  documentId: string;
  operationType: string | null;
  severity: string | null;
  complianceRisk: string | null;
};
