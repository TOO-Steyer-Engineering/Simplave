/**
 * P43c: View models for patterns, lessons, recommendations, and feedback in UI-ready structures.
 */

import type {
  ResolutionPattern,
  LessonLearned,
  GuidanceRecommendation,
  GuidanceFeedbackSummary,
} from "./document-operations-knowledge-types";

export type PatternCardViewModel = {
  id: string;
  code: string;
  title: string;
  status: string;
  summary: string | null;
};

export type LessonCardViewModel = {
  id: string;
  title: string;
  sourceType: string;
  rootCauseCategory: string | null;
  impactLevel: string | null;
  createdAt: string;
};

export type RecommendationCardViewModel = {
  patternId: string;
  patternCode: string;
  patternTitle: string;
  summary: string | null;
  rank: number;
};

export type FeedbackBadgeViewModel = {
  patternId: string;
  totalRatings: number;
  avgUsefulness: number;
  appliedCount: number;
};

export function mapPatternToCardViewModel(p: ResolutionPattern): PatternCardViewModel {
  return { id: p.id, code: p.code, title: p.title, status: p.status, summary: p.summary };
}

export function mapLessonToCardViewModel(l: LessonLearned): LessonCardViewModel {
  return {
    id: l.id,
    title: l.title,
    sourceType: l.sourceType,
    rootCauseCategory: l.rootCauseCategory,
    impactLevel: l.impactLevel,
    createdAt: l.createdAt,
  };
}

export function mapRecommendationToCardViewModel(r: GuidanceRecommendation): RecommendationCardViewModel {
  return {
    patternId: r.patternId,
    patternCode: r.patternCode,
    patternTitle: r.patternTitle,
    summary: r.summary,
    rank: r.rank,
  };
}

export function mapFeedbackToBadgeViewModel(f: GuidanceFeedbackSummary): FeedbackBadgeViewModel {
  return {
    patternId: f.patternId,
    totalRatings: f.totalRatings,
    avgUsefulness: f.avgUsefulness,
    appliedCount: f.appliedCount,
  };
}
