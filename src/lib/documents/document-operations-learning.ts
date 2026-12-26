/**
 * P43c: Helpers for deriving lessons from review sessions, incidents, escalations, and grouping by root cause.
 */

import type { LessonLearned, LessonSourceType } from "./document-operations-knowledge-types";

export type ReviewSessionInput = {
  id: string;
  documentType: string;
  documentId: string;
  findings: Array<{ severity: string; category: string }>;
};

export type IncidentInput = {
  id: string;
  documentType: string;
  documentId: string;
  title: string;
  severity: string;
};

export type EscalationInput = {
  id: string;
  documentType: string;
  documentId: string;
  level: number;
  reason: string | null;
};

export function deriveLessonFromReviewSession(input: ReviewSessionInput): Omit<LessonLearned, "id" | "tenantId" | "createdAt"> {
  const criticalCount = input.findings.filter((f) => f.severity === "critical" || f.severity === "high").length;
  return {
    sourceType: "review",
    sourceReferenceId: input.id,
    title: `Review findings: ${input.documentType}/${input.documentId}`,
    summary: `${input.findings.length} finding(s), ${criticalCount} critical/high`,
    rootCauseCategory: input.findings[0]?.category ?? null,
    impactLevel: criticalCount > 0 ? "high" : "medium",
    recommendationSummary: "Address review findings before closing.",
    status: "draft",
  };
}

export function deriveLessonFromIncident(input: IncidentInput): Omit<LessonLearned, "id" | "tenantId" | "createdAt"> {
  return {
    sourceType: "incident",
    sourceReferenceId: input.id,
    title: input.title,
    summary: `Major incident: ${input.documentType}/${input.documentId}`,
    rootCauseCategory: null,
    impactLevel: input.severity === "critical" ? "high" : "medium",
    recommendationSummary: "Document resolution steps for future reference.",
    status: "draft",
  };
}

export function deriveLessonFromEscalation(input: EscalationInput): Omit<LessonLearned, "id" | "tenantId" | "createdAt"> {
  return {
    sourceType: "escalation",
    sourceReferenceId: input.id,
    title: `Escalation L${input.level}: ${input.documentType}/${input.documentId}`,
    summary: input.reason ?? `Level ${input.level} escalation`,
    rootCauseCategory: null,
    impactLevel: input.level >= 3 ? "high" : "medium",
    recommendationSummary: "Review escalation triggers and response time.",
    status: "draft",
  };
}

export function groupLessonsByRootCause(lessons: LessonLearned[]): Map<string, LessonLearned[]> {
  const map = new Map<string, LessonLearned[]>();
  for (const l of lessons) {
    const key = l.rootCauseCategory ?? "_uncategorized";
    const arr = map.get(key) ?? [];
    arr.push(l);
    map.set(key, arr);
  }
  return map;
}
