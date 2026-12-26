"use client";

import type { ServiceProfileCardViewModel } from "@/lib/documents/document-operations-service-view-model";
import type { ObligationListViewModel } from "@/lib/documents/document-operations-service-view-model";
import type { BreachBannerViewModel } from "@/lib/documents/document-operations-service-view-model";

export type DocumentOperationsServicePanelLabels = {
  title: string;
  effectiveProfile: string;
  activeCommitments: string;
  obligationDue: string;
  breachObligations: string;
  profileApplicability: string;
  empty: string;
  obligationStatusLabels: Record<string, string>;
};

type Props = {
  profile: ServiceProfileCardViewModel | null;
  obligations: ObligationListViewModel[];
  breachBanners: BreachBannerViewModel[];
  labels: DocumentOperationsServicePanelLabels;
};

export function DocumentOperationsServicePanel({ profile, obligations, breachBanners, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {!profile ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.effectiveProfile}</h4>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-medium text-sm">{profile.name}</span>
              <span className="text-xs text-muted-foreground">({profile.code})</span>
              <span className="text-xs text-muted-foreground">· {profile.assignmentSource}</span>
            </div>
          </div>
          {profile.activeObligations > 0 && (
            <div className="text-xs">
              <span className="font-medium text-[var(--shell-text-secondary)]">{labels.activeCommitments}:</span> {profile.activeObligations}
            </div>
          )}
          {profile.breachedObligations > 0 && (
            <div className="rounded bg-[var(--status-bad-bg)] border border-[var(--status-bad-border)] p-2 text-xs text-[var(--status-bad-fg)]">
              <span className="font-medium">{labels.breachObligations}:</span> {profile.breachedObligations}
            </div>
          )}
          {breachBanners.length > 0 && (
            <ul className="space-y-1">
              {breachBanners.map((b) => (
                <li key={b.obligationId} className="text-xs text-[var(--status-bad-fg)]">
                  {b.obligationType} · {b.profileName}
                </li>
              ))}
            </ul>
          )}
          {obligations.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.obligationDue}</h4>
              <ul className="mt-1 space-y-1">
                {obligations.map((o) => (
                  <li key={o.id} className="flex items-center gap-2 text-xs">
                    <span>{o.obligationType}</span>
                    <span className={`px-1.5 py-0.5 rounded ${o.status === "breached" ? "bg-[var(--status-bad-bg)]" : o.status === "active" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--color-neutral-100)]"}`}>
                      {labels.obligationStatusLabels[o.status] ?? o.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
