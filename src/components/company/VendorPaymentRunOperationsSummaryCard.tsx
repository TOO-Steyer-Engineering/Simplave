"use client";

/**
 * VPCO-05: Kompaktes Operations Summary Panel für Vendor Payment Runs.
 * Zeigt den operativen Gesamtzustand auf einen Blick.
 * Nutzt zentrale Helper (Lifecycle Summary, Gap Flags, Ops Indicators).
 */

import type { ReconciliationClosureStatus } from "@/lib/company/vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunFinalizationStatus } from "@/lib/company/vendor-payment-run-finalization";
import type { LifecycleBucket } from "@/lib/company/vendor-payment-run-lifecycle-summary";
import type { VendorPaymentRunGapFlags, VendorPaymentRunOpsIndicators } from "@/lib/company/vendor-payment-run-reporting-shared";

const LIFECYCLE_LABELS: Record<LifecycleBucket, string> = {
  draft: "Entwurf",
  validated: "Validiert",
  exported: "Exportiert",
  submitted: "Eingereicht",
  executed: "Ausgeführt",
  reconciled: "Abgeglichen",
  finalized: "Finalisiert",
  cancelled: "Storniert",
  reversed: "Zurückgebucht",
};

const CLOSURE_LABELS: Record<ReconciliationClosureStatus, string> = {
  open: "Offen",
  partially_reconciled: "Teilweise abgeglichen",
  reconciled: "Abgeglichen",
  exception: "Ausnahme",
  closed_manual: "Manuell geschlossen",
};

const FINALIZATION_LABELS: Record<VendorPaymentRunFinalizationStatus, string> = {
  not_ready: "Nicht bereit",
  ready_to_finalize: "Bereit zur Finalisierung",
  finalized: "Finalisiert",
  blocked: "Blockiert",
};

type Props = {
  lifecycleBucket: LifecycleBucket;
  closureStatus: ReconciliationClosureStatus;
  finalizationStatus: VendorPaymentRunFinalizationStatus;
  executionStatus: string;
  submissionState: string;
  exceptionCount: number;
  gapFlags: VendorPaymentRunGapFlags;
  opsIndicators: VendorPaymentRunOpsIndicators;
};

export function VendorPaymentRunOperationsSummaryCard({
  lifecycleBucket,
  closureStatus,
  finalizationStatus,
  executionStatus,
  submissionState,
  exceptionCount,
  gapFlags,
  opsIndicators,
}: Props) {
  const hasGaps =
    gapFlags.validatedButNotExported ||
    gapFlags.exportedButNotSubmitted ||
    gapFlags.submittedWithoutExecutionFeedback ||
    gapFlags.reconciledNotFinalized;

  return (
    <div className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)] mb-3">
        Operations Summary
      </h3>
      <div className="grid gap-2 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 text-xs">
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
          <span className="text-[var(--shell-text-muted)] block">Lifecycle</span>
          <span className="font-medium">{LIFECYCLE_LABELS[lifecycleBucket] ?? lifecycleBucket}</span>
        </div>
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
          <span className="text-[var(--shell-text-muted)] block">Submission</span>
          <span className="font-medium">{submissionState}</span>
        </div>
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
          <span className="text-[var(--shell-text-muted)] block">Execution</span>
          <span className="font-medium">{executionStatus}</span>
        </div>
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
          <span className="text-[var(--shell-text-muted)] block">Closure</span>
          <span className={`rounded px-1.5 py-0.5 text-xs ${
            closureStatus === "reconciled" ? "bg-[var(--status-ok-bg)]" :
            closureStatus === "exception" ? "bg-[var(--status-bad-bg)]" :
            "bg-[var(--color-neutral-100)]"
          }`}>
            {CLOSURE_LABELS[closureStatus]}
          </span>
        </div>
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
          <span className="text-[var(--shell-text-muted)] block">Finalization</span>
          <span className={`rounded px-1.5 py-0.5 text-xs ${
            finalizationStatus === "finalized" ? "bg-[var(--status-ok-bg)]" :
            finalizationStatus === "ready_to_finalize" ? "bg-[var(--status-ok-bg)]" :
            finalizationStatus === "blocked" ? "bg-[var(--status-warn-bg)]" :
            "bg-[var(--color-neutral-100)]"
          }`}>
            {FINALIZATION_LABELS[finalizationStatus]}
          </span>
        </div>
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
          <span className="text-[var(--shell-text-muted)] block">Exceptions</span>
          <span className={exceptionCount > 0 ? "font-medium text-[var(--status-bad-fg)]" : ""}>
            {exceptionCount}
          </span>
        </div>
      </div>
      {hasGaps && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {gapFlags.validatedButNotExported && (
            <span className="ui-status ui-status--warn">
              Validiert, nicht exportiert
            </span>
          )}
          {gapFlags.exportedButNotSubmitted && (
            <span className="ui-status ui-status--warn">
              Exportiert, nicht submitted
            </span>
          )}
          {gapFlags.submittedWithoutExecutionFeedback && (
            <span className="ui-status ui-status--warn">
              Ohne Execution-Feedback
            </span>
          )}
          {gapFlags.reconciledNotFinalized && (
            <span className="ui-status ui-status--ok">
              Reconciled, nicht finalisiert
            </span>
          )}
        </div>
      )}
    </div>
  );
}
