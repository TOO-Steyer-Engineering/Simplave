"use client";
import { Input } from "@/components/ui/input";

import { useT } from "@/i18n/useT";
import type {
  VendorPaymentRunFinalizationStatus,
  VendorPaymentRunFinalizationReasonCode,
} from "@/lib/company/vendor-payment-run-finalization";
import {
  finalizeVendorPaymentRunAction,
  reopenVendorPaymentRunFinalizationAction,
} from "../actions";

const FINALIZATION_STATUS_KEY: Record<VendorPaymentRunFinalizationStatus, string> = {
  not_ready: "financeVendorPaymentReporting.finalization.notReady",
  ready_to_finalize: "financeVendorPaymentReporting.finalization.readyToFinalize",
  finalized: "financeVendorPaymentReporting.finalization.finalized",
  blocked: "financeVendorPaymentReporting.finalization.blocked",
};

type Props = {
  runId: string;
  finalizationStatus: VendorPaymentRunFinalizationStatus;
  reasons: VendorPaymentRunFinalizationReasonCode[];
  canFinalize: boolean;
  canReopenOperationally: boolean;
  isFinalized: boolean;
  finalizationInfo?: {
    finalizedAt: string;
    finalizedBy: string | null;
    finalizationNote: string | null;
  } | null;
};

export function FinalizationPanel({
  runId,
  finalizationStatus,
  reasons,
  canFinalize,
  canReopenOperationally,
  isFinalized,
  finalizationInfo,
}: Props) {
  const t = useT();

  return (
    <div className="ui-section p-4 space-y-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("financeVendorPaymentRun.finalizationPanel.title")}
      </h3>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 text-sm">
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.finalizationPanel.statusLabel")}
          </span>
          <p className="mt-1">
            <span
              className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                finalizationStatus === "finalized"
                  ? "bg-[var(--status-ok-bg)]"
                  : finalizationStatus === "ready_to_finalize"
                    ? "bg-[var(--status-ok-bg)]"
                    : finalizationStatus === "blocked"
                      ? "bg-[var(--status-bad-bg)]"
                      : "bg-[var(--color-neutral-100)]"
              }`}
            >
              {t(FINALIZATION_STATUS_KEY[finalizationStatus])}
            </span>
          </p>
        </div>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.finalizationPanel.reasonsLabel")}
          </span>
          <p className="mt-1 flex flex-wrap gap-1">
            {reasons.length === 0 ? (
              <span className="text-[var(--shell-text-muted)]">—</span>
            ) : (
              reasons.map((code) => (
                <span
                  key={code}
                  className="rounded px-1.5 py-0.5 text-xs bg-[var(--color-neutral-100)]"
                >
                  {t(`financeVendorPaymentRun.finalizationPanel.reasonCodes.${code}`) ===
                  `financeVendorPaymentRun.finalizationPanel.reasonCodes.${code}`
                    ? code
                    : t(`financeVendorPaymentRun.finalizationPanel.reasonCodes.${code}`)}
                </span>
              ))
            )}
          </p>
        </div>
      </div>

      {finalizationInfo && (
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 text-sm">
          <span className="text-xs font-medium text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.finalizationPanel.finalizedAtLabel")}
          </span>
          <p className="mt-1">{new Date(finalizationInfo.finalizedAt).toLocaleString()}</p>
          {finalizationInfo.finalizationNote && (
            <p className="mt-1 text-[var(--shell-text-secondary)]">{finalizationInfo.finalizationNote}</p>
          )}
        </div>
      )}

      {isFinalized && (
        <p className="text-xs text-[var(--status-warn-fg)]">
          {t("financeVendorPaymentRun.finalizationPanel.finalizedNote")}
        </p>
      )}

      {finalizationStatus === "blocked" && reasons.length > 0 && (
        <p className="text-xs text-[var(--status-bad-fg)]">
          {t("financeVendorPaymentRun.finalizationPanel.blockedNote")}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--shell-border-subtle)]">
        {canFinalize && (
          <form action={finalizeVendorPaymentRunAction.bind(null, runId)} className="inline-flex flex-wrap items-center gap-2">
            <Input
              type="text"
              name="finalization_note"
              placeholder={t("financeVendorPaymentRun.finalizationPanel.finalizeNotePlaceholder")}
              className="w-48 text-sm"
             />
            <button
              type="submit"
              className="rounded-[5px] border border-[var(--status-ok)] bg-[var(--status-ok-bg)] px-4 py-2 text-sm font-medium text-[var(--status-ok-fg)]"
            >
              {t("financeVendorPaymentRun.finalizationPanel.finalizeAction")}
            </button>
          </form>
        )}
        {canReopenOperationally && (
          <form action={reopenVendorPaymentRunFinalizationAction.bind(null, runId)} className="inline-flex flex-wrap items-center gap-2">
            <Input
              type="text"
              name="reopen_note"
              required
              placeholder={t("financeVendorPaymentRun.finalizationPanel.reopenNotePlaceholder")}
              className="w-56 text-sm"
             />
            <button
              type="submit"
              className="rounded-[5px] border border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-4 py-2 text-sm font-medium text-[var(--status-warn-fg)]"
            >
              {t("financeVendorPaymentRun.finalizationPanel.reopenAction")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
