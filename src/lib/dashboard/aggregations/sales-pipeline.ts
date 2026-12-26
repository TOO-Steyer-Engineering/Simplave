import type { MetricSegment } from "@/lib/dashboard/metric-types";

export type PipelineDealRow = { stage_id: string };
export type PipelineStageRow = { id: string; label: string; sort_order: number };

/** Zählt offene Deals je Pipeline-Phase. Gibt ALLE Phasen (auch mit 0) in sort_order-Reihenfolge zurück. */
export function aggregateDealsByStage(
  deals: PipelineDealRow[],
  stages: PipelineStageRow[],
): MetricSegment[] {
  const counts = new Map<string, number>();
  for (const d of deals) {
    counts.set(d.stage_id, (counts.get(d.stage_id) ?? 0) + 1);
  }
  return [...stages]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => ({ label: s.label, value: counts.get(s.id) ?? 0 }));
}
