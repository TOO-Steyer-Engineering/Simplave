"use client";

import { useState } from "react";
import { runOperationOptimization } from "@/app/(main)/dashboard/finance/_actions/document-operations-optimization";
import type { RecommendationListRowViewModel } from "@/lib/documents/document-operations-optimization-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsOptimizationPanelLabels = {
  title: string;
  rankedRecommendations: string;
  rationale: string;
  expectedImpact: string;
  runOptimization: string;
  empty: string;
  recommendationTypeLabels: Record<string, string>;
};

type Props = {
  recommendations: RecommendationListRowViewModel[];
  labels: DocumentOperationsOptimizationPanelLabels;
  profileId?: string;
};

export function DocumentOperationsOptimizationPanel({ recommendations, labels, profileId }: Props) {
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    if (!profileId) return;
    setRunning(true);
    await runOperationOptimization(profileId);
    setRunning(false);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        {profileId && (
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {labels.runOptimization}
          </button>
        )}
      </div>
      {recommendations.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {recommendations.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
              <span className="font-medium">#{r.priorityRank}</span>
              <span>{labels.recommendationTypeLabels[r.recommendationType] ?? r.recommendationType}</span>
              <span className={`px-1.5 py-0.5 rounded ${r.badge === "recommended" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--color-neutral-100)]"}`}>{r.status}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
