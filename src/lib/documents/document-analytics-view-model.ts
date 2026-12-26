/**
 * P42w: Renderer-neutral view models for analytics snapshots and review sessions.
 */

import type { AnalyticsSnapshot, OperationalMetricPayload, ReviewSession, ReviewFinding, ReviewAction } from "./document-analytics-types";
import { computeMetricDelta, getTopBottlenecks } from "./document-analytics-aggregator";
import { summarizeReviewSession } from "./document-review-workflow";

export type AnalyticsSnapshotViewModel = {
  id: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  metrics: OperationalMetricPayload;
  deltas: Record<string, { current: number; previous: number; delta: number; deltaPercent: number }> | null;
  bottlenecks: Array<{ metric: string; value: number; severity: string }>;
  generatedAt: string;
};

export type ReviewSessionViewModel = {
  id: string;
  title: string;
  status: string;
  periodLabel: string;
  findingCount: number;
  criticalFindings: number;
  openActions: number;
  completedActions: number;
  overallHealth: string;
  createdAt: string;
};

export type ReviewDetailViewModel = {
  session: ReviewSessionViewModel;
  findings: Array<{ id: string; severity: string; category: string; description: string; linkedDocumentId: string | null }>;
  actions: Array<{ id: string; title: string; owner: string | null; dueDate: string | null; status: string; isOverdue: boolean }>;
};

export function mapSnapshotToViewModel(snapshot: AnalyticsSnapshot, previousSnapshot: AnalyticsSnapshot | null): AnalyticsSnapshotViewModel {
  const deltas = previousSnapshot ? computeMetricDelta(snapshot.metrics, previousSnapshot.metrics) : null;
  const bottlenecks = getTopBottlenecks(snapshot.metrics);
  return {
    id: snapshot.id, periodType: snapshot.periodType,
    periodStart: snapshot.periodStart, periodEnd: snapshot.periodEnd,
    metrics: snapshot.metrics, deltas, bottlenecks, generatedAt: snapshot.generatedAt,
  };
}

export function mapReviewSessionToViewModel(session: ReviewSession, findings: ReviewFinding[], actions: ReviewAction[]): ReviewSessionViewModel {
  const summary = summarizeReviewSession(session, findings, actions);
  return {
    id: session.id, title: session.title, status: session.status,
    periodLabel: `${session.periodType}: ${session.periodStart.substring(0, 10)} – ${session.periodEnd.substring(0, 10)}`,
    findingCount: summary.findingCount, criticalFindings: summary.criticalFindings,
    openActions: summary.openActions, completedActions: summary.completedActions,
    overallHealth: summary.overallHealth, createdAt: session.createdAt,
  };
}

export function mapReviewDetailToViewModel(session: ReviewSession, findings: ReviewFinding[], actions: ReviewAction[]): ReviewDetailViewModel {
  const now = new Date();
  return {
    session: mapReviewSessionToViewModel(session, findings, actions),
    findings: findings.map((f) => ({ id: f.id, severity: f.severity, category: f.category, description: f.description, linkedDocumentId: f.linkedDocumentId })),
    actions: actions.map((a) => ({
      id: a.id, title: a.title, owner: a.owner, dueDate: a.dueDate, status: a.status,
      isOverdue: a.dueDate != null && a.status !== "completed" && a.status !== "cancelled" && new Date(a.dueDate) < now,
    })),
  };
}
