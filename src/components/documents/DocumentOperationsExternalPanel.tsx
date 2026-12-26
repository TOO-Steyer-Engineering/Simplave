"use client";

import { useState, useTransition } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { revokeExternalSession, closeExternalSession } from "@/app/(main)/dashboard/finance/_actions/document-operations-external";
import type { ExternalSessionCardViewModel } from "@/lib/documents/document-operations-external-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsExternalPanelLabels = {
  title: string;
  empty: string;
  externalParty: string;
  expiresAt: string;
  evidenceCount: string;
  pendingResponse: string;
  responded: string;
  revoke: string;
  close: string;
  statusLabels: Record<string, string>;
  badgeLabels: Record<string, string>;
};

type Props = {
  sessions: ExternalSessionCardViewModel[];
  documentId: string;
  labels: DocumentOperationsExternalPanelLabels;
  onRevoke?: (sessionId: string) => void;
  onClose?: (sessionId: string) => void;
};

export function DocumentOperationsExternalPanel({ sessions, documentId, labels, onRevoke, onClose }: Props) {
  const [, startTransition] = useTransition();
  const fmt = useRegionalFormatters();

  const handleRevoke = (sessionId: string) => {
    startTransition(async () => {
      await revokeExternalSession(sessionId);
      onRevoke?.(sessionId);
    });
  };

  const handleClose = (sessionId: string) => {
    startTransition(async () => {
      await closeExternalSession(sessionId);
      onClose?.(sessionId);
    });
  };

  return (
    <section className="rounded-lg border border-[var(--theme-card-accent-border)] ui-surface-brand-tint p-4">
      <h3 className="text-sm font-semibold text-company-primary">{labels.title}</h3>
      {sessions.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 mt-2">
          {sessions.map((s) => (
            <li key={s.id} className="rounded-lg border border-[var(--theme-card-accent-border)] p-2 text-xs bg-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{s.sessionCode}</span>
                  <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] ${s.badge === "active" ? "bg-[var(--status-ok-bg)]" : s.badge === "responded" ? "bg-[var(--theme-badge-soft-bg)]" : "bg-[var(--color-neutral-100)]"}`}>
                    {labels.badgeLabels[s.badge] ?? s.badge}
                  </span>
                </div>
                {(s.badge === "active" || s.badge === "responded") && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => handleRevoke(s.id)}
                      className="px-2 py-0.5 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] hover:bg-[var(--status-warn-bg)]"
                    >
                      {labels.revoke}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClose(s.id)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {labels.close}
                    </button>
                  </div>
                )}
              </div>
              {s.externalPartyName && (
                <div className="text-muted-foreground mt-0.5">{labels.externalParty}: {s.externalPartyName}</div>
              )}
              <div className="text-muted-foreground mt-0.5">
                {labels.expiresAt}: {fmt.date(s.expiresAt)} · {labels.evidenceCount}: {s.evidenceCount}
              </div>
              {s.hasResponse && <span className="text-company-primary text-[10px] mt-0.5 block">{labels.responded}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
