"use client";

import { useState } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { runOperationCertification } from "@/app/(main)/dashboard/finance/_actions/document-operations-certification";
import type { CertificationCardViewModel, ReadinessBannerViewModel } from "@/lib/documents/document-operations-certification-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsCertificationPanelLabels = {
  title: string;
  certificationStatus: string;
  gateOutcomes: string;
  validityWindow: string;
  failedRationale: string;
  runCertification: string;
  empty: string;
  resultLabels: Record<string, string>;
};

type Props = {
  certificationCard: CertificationCardViewModel | null;
  readinessBanner: ReadinessBannerViewModel | null;
  gateResults: Array<{ gateCode: string; gateType: string; result: string; rationale: string }>;
  profileId: string | null;
  labels: DocumentOperationsCertificationPanelLabels;
};

export function DocumentOperationsCertificationPanel({
  certificationCard,
  readinessBanner,
  gateResults,
  profileId,
  labels,
}: Props) {
  const fmt = useRegionalFormatters();
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    if (!profileId) return;
    setRunning(true);
    await runOperationCertification(profileId);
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
            {labels.runCertification}
          </button>
        )}
      </div>
      {!certificationCard && !readinessBanner ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {readinessBanner && (
            <div
              className={`rounded p-2 text-xs ${
                readinessBanner.badge === "pass"
                  ? "bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)]"
                  : readinessBanner.badge === "conditional_pass"
                    ? "bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)]"
                    : readinessBanner.badge === "fail"
                      ? "bg-[var(--status-bad-bg)] border border-[var(--status-bad-border)]"
                      : "bg-[var(--color-neutral-100)] border border-[var(--shell-border-subtle)]"
              }`}
            >
              <span className="font-medium">{labels.certificationStatus}: </span>
              {labels.resultLabels[readinessBanner.resultStatus] ?? readinessBanner.resultStatus}
              {readinessBanner.failedGateCount > 0 && (
                <span className="ml-1">({readinessBanner.failedGateCount} blocking)</span>
              )}
            </div>
          )}
          {certificationCard?.validUntil && (
            <div className="text-xs text-[var(--shell-text-secondary)]">
              {labels.validityWindow}: {fmt.date(certificationCard.validUntil)}
              {certificationCard.expired && " (expired)"}
            </div>
          )}
          {gateResults.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.gateOutcomes}</h4>
              <ul className="mt-1 space-y-1 max-h-32 overflow-y-auto">
                {gateResults.map((g) => (
                  <li key={g.gateCode} className="flex items-center gap-2 text-xs">
                    <span
                      className={`px-1.5 py-0.5 rounded ${
                        g.result === "pass" ? "bg-[var(--status-ok-bg)]" : g.result === "warn" ? "bg-[var(--status-warn-bg)]" : g.result === "fail" ? "bg-[var(--status-bad-bg)]" : "bg-[var(--color-neutral-100)]"
                      }`}
                    >
                      {g.result}
                    </span>
                    <span className="font-medium">{g.gateCode}</span>
                    <span className="text-[var(--shell-text-muted)]">{g.rationale}</span>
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
