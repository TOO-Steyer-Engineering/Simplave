"use client";

import { reviewOperationOptimizationRecommendation, dismissOperationOptimizationRecommendation } from "@/app/(main)/dashboard/finance/_actions/document-operations-optimization";
import type { RecommendationListRowViewModel } from "@/lib/documents/document-operations-optimization-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type OptimizationRecommendationListPanelLabels = {
  title: string;
  type: string;
  priority: string;
  status: string;
  rationale: string;
  expectedImpact: string;
  review: string;
  dismiss: string;
  empty: string;
};

type Props = {
  recommendations: RecommendationListRowViewModel[];
  labels: OptimizationRecommendationListPanelLabels;
};

export function OptimizationRecommendationListPanel({ recommendations, labels }: Props) {
  const handleReview = async (id: string) => {
    await reviewOperationOptimizationRecommendation(id);
    window.location.reload();
  };

  const handleDismiss = async (id: string) => {
    await dismissOperationOptimizationRecommendation(id);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {recommendations.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-64 overflow-y-auto">
          {recommendations.map((r) => (
            <li key={r.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">{labels.priority}: {r.priorityRank}</span>
                  <span className="ml-2">{r.recommendationType}</span>
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-[var(--color-neutral-100)]">{r.status}</span>
                </div>
                {r.status === "open" && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => handleReview(r.id)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {labels.review}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismiss(r.id)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {labels.dismiss}
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
