/**
 * P43c: Pure deterministic helpers for contextual pattern resolution, ranking, knowledge coverage, and guidance recommendations.
 * Guidance is advisory only and must not trigger state mutations.
 */

import type { ResolutionPattern, KnowledgeContext, GuidanceRecommendation } from "./document-operations-knowledge-types";

export function resolveApplicableResolutionPatterns(
  patterns: ResolutionPattern[],
  context: KnowledgeContext
): ResolutionPattern[] {
  return patterns
    .filter((p) => p.status === "active")
    .filter((p) => !p.documentTypeFilter || p.documentTypeFilter === context.documentType)
    .filter((p) => !p.operationTypeFilter || p.operationTypeFilter === (context.operationType ?? ""))
    .filter((p) => !p.severityFilter || p.severityFilter === (context.severity ?? ""))
    .filter((p) => !p.complianceFilter || p.complianceFilter === (context.complianceRisk ?? ""));
}

export function rankResolutionPatterns(patterns: ResolutionPattern[], context: KnowledgeContext): ResolutionPattern[] {
  const scored = patterns.map((p) => ({
    pattern: p,
    score: computeMatchScore(p, context),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.pattern);
}

function computeMatchScore(p: ResolutionPattern, ctx: KnowledgeContext): number {
  let s = 0;
  if (p.documentTypeFilter && p.documentTypeFilter === ctx.documentType) s += 10;
  if (p.severityFilter && p.severityFilter === (ctx.severity ?? "")) s += 5;
  if (p.operationTypeFilter && p.operationTypeFilter === (ctx.operationType ?? "")) s += 5;
  return s;
}

export function summarizeKnowledgeCoverage(patterns: ResolutionPattern[]): {
  total: number;
  active: number;
  byDocumentType: Record<string, number>;
} {
  const active = patterns.filter((p) => p.status === "active");
  const byDocumentType: Record<string, number> = {};
  for (const p of active) {
    const k = p.documentTypeFilter ?? "_any";
    byDocumentType[k] = (byDocumentType[k] ?? 0) + 1;
  }
  return { total: patterns.length, active: active.length, byDocumentType };
}

export function buildGuidanceRecommendationSet(
  patterns: ResolutionPattern[],
  context: KnowledgeContext,
  limit?: number
): GuidanceRecommendation[] {
  const applicable = resolveApplicableResolutionPatterns(patterns, context);
  const ranked = rankResolutionPatterns(applicable, context);
  const out: GuidanceRecommendation[] = ranked.slice(0, limit ?? 5).map((p, i) => ({
    patternId: p.id,
    patternCode: p.code,
    patternTitle: p.title,
    summary: p.summary,
    rank: i + 1,
    matchScore: computeMatchScore(p, context),
  }));
  return out;
}

export function computeGuidanceBadge(recommendationCount: number): "none" | "low" | "medium" | "high" {
  if (recommendationCount === 0) return "none";
  if (recommendationCount <= 2) return "low";
  if (recommendationCount <= 4) return "medium";
  return "high";
}
