/**
 * P43b: Deterministic helpers for capacity snapshots, pressure, signals, and ownership-gap ranking.
 */

import type { CapacityMetrics, CapacitySnapshot, QueueItem } from "./document-operations-queue-types";

export function buildCapacitySnapshot(
  scope: "user" | "role" | "team",
  referenceId: string,
  items: QueueItem[],
  snapshotDate: string
): CapacitySnapshot {
  const metrics = computeCapacityMetrics(items);
  return {
    scope,
    referenceId,
    snapshotDate,
    metrics,
    generatedAt: new Date().toISOString(),
  };
}

function computeCapacityMetrics(items: QueueItem[]): CapacityMetrics {
  const openCount = items.length;
  const breachedCount = items.filter((i) => i.slaState === "breach").length;
  const escalatedCount = items.filter((i) => i.hasOpenEscalation).length;
  const approvalBacklog = items.filter((i) => i.hasPendingApproval).length;
  const urgencyScore = breachedCount * 10 + escalatedCount * 5 + approvalBacklog * 3;
  return {
    openCount,
    breachedCount,
    escalatedCount,
    approvalBacklog,
    urgencyScore,
  };
}

export function computeCapacityPressure(metrics: CapacityMetrics): "critical" | "high" | "medium" | "low" {
  if (metrics.breachedCount > 5 || metrics.urgencyScore > 50) return "critical";
  if (metrics.breachedCount > 0 || metrics.escalatedCount > 3) return "high";
  if (metrics.openCount > 20 || metrics.approvalBacklog > 5) return "medium";
  return "low";
}

export function summarizeCapacitySignals(snapshots: CapacitySnapshot[]): {
  totalOpen: number;
  totalBreached: number;
  pressure: "critical" | "high" | "medium" | "low";
} {
  const totalOpen = snapshots.reduce((s, n) => s + n.metrics.openCount, 0);
  const totalBreached = snapshots.reduce((s, n) => s + n.metrics.breachedCount, 0);
  const maxUrgency = Math.max(...snapshots.map((n) => n.metrics.urgencyScore), 0);
  const pressure: "critical" | "high" | "medium" | "low" =
    totalBreached > 5 || maxUrgency > 50 ? "critical" :
    totalBreached > 0 || maxUrgency > 20 ? "high" :
    totalOpen > 50 ? "medium" : "low";
  return { totalOpen, totalBreached, pressure };
}

export function rankOwnershipGaps(items: QueueItem[]): QueueItem[] {
  return [...items]
    .filter((i) => i.ownershipState === "unassigned")
    .sort((a, b) => {
      const aSev = ["critical", "high", "medium", "low", "info"].indexOf(a.severity);
      const bSev = ["critical", "high", "medium", "low", "info"].indexOf(b.severity);
      return aSev - bSev;
    });
}
