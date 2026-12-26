"use client";

import { useState } from "react";
import type { PortalTouchpoint } from "@/lib/documents/document-operations-portal-types";
import type { PortalThreadSummaryViewModel } from "@/lib/documents/document-operations-portal-view-model";

export type ExternalPortalTouchpointPanelLabels = {
  title: string;
  limitedAccess: string;
  visibleStatuses: string;
  openThreads: string;
  requests: string;
  artifacts: string;
  postMessage: string;
  submitArtifact: string;
  acknowledgeRequest: string;
  empty: string;
};

type Props = {
  touchpoint: PortalTouchpoint | null;
  visibleStatuses: string[];
  allowedActions: string[];
  threads: PortalThreadSummaryViewModel[];
  labels: ExternalPortalTouchpointPanelLabels;
};

export function ExternalPortalTouchpointPanel({
  touchpoint,
  visibleStatuses,
  allowedActions,
  threads,
  labels,
}: Props) {
  if (!touchpoint) {
    return (
      <section className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/50 p-4">
        <p className="text-sm text-[var(--status-warn-fg)]">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/50 p-4">
      <h2 className="text-lg font-semibold text-[var(--shell-text-primary)]">{labels.title}</h2>
      <p className="text-xs text-[var(--status-warn-fg)] mt-1">{labels.limitedAccess}</p>

      <div className="mt-4 space-y-4">
        {visibleStatuses.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{labels.visibleStatuses}</h3>
            <ul className="mt-1 flex flex-wrap gap-1">
              {visibleStatuses.map((s, i) => (
                <li key={i} className="px-2 py-0.5 rounded bg-[var(--shell-muted-bg)] text-[var(--shell-text-primary)] text-xs">{s}</li>
              ))}
            </ul>
          </div>
        )}

        {threads.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{labels.openThreads}</h3>
            <ul className="mt-1 space-y-1">
              {threads.map((t) => (
                <li key={t.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
                  {t.subject ?? "Thread"} · {t.threadStatus}
                </li>
              ))}
            </ul>
          </div>
        )}

        {allowedActions.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">Verfügbare Aktionen</h3>
            <ul className="mt-1 flex flex-wrap gap-1">
              {allowedActions.includes("post_message") && <li className="px-2 py-0.5 rounded bg-[var(--theme-badge-soft-bg)] text-company-primary text-xs">{labels.postMessage}</li>}
              {allowedActions.includes("upload_evidence") && <li className="px-2 py-0.5 rounded bg-[var(--theme-badge-soft-bg)] text-company-primary text-xs">{labels.submitArtifact}</li>}
              {allowedActions.includes("acknowledge_request") && <li className="px-2 py-0.5 rounded bg-[var(--theme-badge-soft-bg)] text-company-primary text-xs">{labels.acknowledgeRequest}</li>}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
