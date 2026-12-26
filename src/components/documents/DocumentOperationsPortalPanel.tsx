"use client";

import { useState, useTransition } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { pausePortalTouchpoint, revokePortalTouchpoint, closePortalTouchpoint } from "@/app/(main)/dashboard/finance/_actions/document-operations-portal";
import type { PortalCardViewModel } from "@/lib/documents/document-operations-portal-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsPortalPanelLabels = {
  title: string;
  empty: string;
  portalCode: string;
  portalType: string;
  status: string;
  visibleStatuses: string;
  expiresAt: string;
  pause: string;
  revoke: string;
  close: string;
  badgeLabels: Record<string, string>;
};

type Props = {
  touchpoints: PortalCardViewModel[];
  documentId: string;
  labels: DocumentOperationsPortalPanelLabels;
};

export function DocumentOperationsPortalPanel({ touchpoints, documentId, labels }: Props) {
  const [, startTransition] = useTransition();
  const fmt = useRegionalFormatters();

  const handlePause = (id: string) => {
    startTransition(async () => {
      await pausePortalTouchpoint(id);
      window.location.reload();
    });
  };

  const handleRevoke = (id: string) => {
    startTransition(async () => {
      await revokePortalTouchpoint(id);
      window.location.reload();
    });
  };

  const handleClose = (id: string) => {
    startTransition(async () => {
      await closePortalTouchpoint(id);
      window.location.reload();
    });
  };

  return (
    <section className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--status-ok-fg)]">{labels.title}</h3>
      {touchpoints.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 mt-2">
          {touchpoints.map((t) => (
            <li key={t.id} className="rounded-lg border border-[var(--status-ok-border)] p-2 text-xs bg-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{t.portalCode}</span>
                  <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] ${t.badge === "active" ? "bg-[var(--status-ok-bg)]" : t.badge === "paused" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--color-neutral-100)]"}`}>
                    {labels.badgeLabels[t.badge] ?? t.badge}
                  </span>
                </div>
                {(t.badge === "active" || t.badge === "paused") && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => handlePause(t.id)}
                      className="px-2 py-0.5 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] hover:bg-[var(--status-warn-bg)]"
                    >
                      {labels.pause}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRevoke(t.id)}
                      className="px-2 py-0.5 rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]"
                    >
                      {labels.revoke}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClose(t.id)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {labels.close}
                    </button>
                  </div>
                )}
              </div>
              <div className="text-muted-foreground mt-0.5">
                {labels.portalType}: {t.portalType} · {labels.visibleStatuses}: {t.visibleStatusCount}
              </div>
              {t.expiresAt && (
                <div className="text-muted-foreground mt-0.5">{labels.expiresAt}: {fmt.date(t.expiresAt)}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
