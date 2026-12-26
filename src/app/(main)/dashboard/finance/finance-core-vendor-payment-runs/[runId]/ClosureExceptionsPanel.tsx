"use client";
import { Input } from "@/components/ui/input";

import { useT } from "@/i18n/useT";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import type {
  ReconciliationClosureStatus,
  ReconciliationClosureReasonCode,
} from "@/lib/company/vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunException } from "@/lib/company/vendor-payment-run-exceptions";
import {
  closeVendorPaymentRunManuallyAction,
  reopenVendorPaymentRunAction,
} from "../actions";

const CLOSURE_STATUS_KEY: Record<ReconciliationClosureStatus, string> = {
  open: "financeVendorPaymentReporting.closure.open",
  partially_reconciled: "financeVendorPaymentReporting.closure.partiallyReconciled",
  reconciled: "financeVendorPaymentReporting.closure.reconciled",
  exception: "financeVendorPaymentReporting.closure.exception",
  closed_manual: "financeVendorPaymentReporting.closure.closedManual",
};

type Props = {
  runId: string;
  closureStatus: ReconciliationClosureStatus;
  reasonCodes: ReconciliationClosureReasonCode[];
  exceptions: VendorPaymentRunException[];
  isManuallyClosed: boolean;
  canManualClose: boolean;
  canReopen: boolean;
  manualCloseInfo?: {
    closedAt: string;
    closedBy: string | null;
    resolutionNote: string;
  } | null;
};

export function ClosureExceptionsPanel({
  runId,
  closureStatus,
  reasonCodes,
  exceptions,
  isManuallyClosed,
  canManualClose,
  canReopen,
  manualCloseInfo,
}: Props) {
  const t = useT();
  const blockerCount = exceptions.filter((e) => e.severity === "blocker").length;
  const warningCount = exceptions.filter((e) => e.severity === "warning").length;

  const getNextStepHint = (): string => {
    if (closureStatus === "exception") return t("financeVendorPaymentRun.closurePanel.nextStep.exception");
    if (closureStatus === "partially_reconciled") {
      return t("financeVendorPaymentRun.closurePanel.nextStep.partiallyReconciled");
    }
    if (closureStatus === "reconciled") return t("financeVendorPaymentRun.closurePanel.nextStep.reconciled");
    if (closureStatus === "closed_manual") return t("financeVendorPaymentRun.closurePanel.nextStep.closedManual");
    return t("financeVendorPaymentRun.closurePanel.nextStep.default");
  };

  return (
    <div className="ui-section p-4 space-y-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("financeVendorPaymentRun.closurePanel.title")}
      </h3>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 text-sm">
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.closurePanel.closureStatusLabel")}
          </span>
          <p className="mt-1">
            <span
              className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                closureStatus === "reconciled"
                  ? "bg-[var(--status-ok-bg)]"
                  : closureStatus === "closed_manual"
                    ? "bg-[var(--color-neutral-100)]"
                    : closureStatus === "exception"
                      ? "bg-[var(--status-bad-bg)]"
                      : closureStatus === "partially_reconciled"
                        ? "bg-[var(--status-warn-bg)]"
                        : "bg-[var(--color-neutral-100)]"
              }`}
            >
              {t(CLOSURE_STATUS_KEY[closureStatus])}
            </span>
          </p>
        </div>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.closurePanel.reasonBadgesLabel")}
          </span>
          <p className="mt-1 flex flex-wrap gap-1">
            {reasonCodes.length === 0 ? (
              <span className="text-[var(--shell-text-muted)]">—</span>
            ) : (
              reasonCodes.map((code) => (
                <span
                  key={code}
                  className="rounded px-1.5 py-0.5 text-xs bg-[var(--color-neutral-100)]"
                >
                  {t(`financeVendorPaymentRun.closurePanel.reasonCodes.${code}`) ===
                  `financeVendorPaymentRun.closurePanel.reasonCodes.${code}`
                    ? code
                    : t(`financeVendorPaymentRun.closurePanel.reasonCodes.${code}`)}
                </span>
              ))
            )}
          </p>
        </div>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.closurePanel.openExceptionsLabel")}
          </span>
          <p className="mt-1">
            {blockerCount > 0 && (
              <span className="text-[var(--status-bad-fg)] font-medium">
                {t("financeVendorPaymentRun.closurePanel.blockerCount", { count: blockerCount })}
              </span>
            )}
            {blockerCount > 0 && warningCount > 0 && " · "}
            {warningCount > 0 && (
              <span className="text-[var(--status-warn-fg)]">
                {t("financeVendorPaymentRun.closurePanel.warningCount", { count: warningCount })}
              </span>
            )}
            {blockerCount === 0 && warningCount === 0 && (
              <span className="text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.closurePanel.none")}</span>
            )}
          </p>
        </div>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.closurePanel.nextStepLabel")}
          </span>
          <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{getNextStepHint()}</p>
        </div>
      </div>

      {manualCloseInfo && (
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 text-sm">
          <span className="text-xs font-medium text-[var(--shell-text-muted)]">
            {t("financeVendorPaymentRun.closurePanel.manualCloseLabel")}
          </span>
          <p className="mt-1">
            {new Date(manualCloseInfo.closedAt).toLocaleString()}
            {manualCloseInfo.resolutionNote && (
              <span className="block mt-1 text-[var(--shell-text-secondary)]">{manualCloseInfo.resolutionNote}</span>
            )}
          </p>
        </div>
      )}

      {exceptions.length > 0 && (
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)] mb-2">
            {t("financeVendorPaymentRun.closurePanel.exceptionsBySeverity")}
          </h4>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {[...exceptions]
              .sort((a, b) => (a.severity === "blocker" && b.severity !== "blocker" ? -1 : 0))
              .map((ex, idx) => (
                <div
                  key={`${ex.code}-${ex.runItemId ?? ""}-${idx}`}
                  className="rounded-[5px] border border-[var(--shell-border-subtle)] px-3 py-2 text-xs flex items-center gap-2"
                >
                  <span
                    className={`rounded px-1.5 py-0.5 font-medium ${
                      ex.severity === "blocker"
                        ? "ui-status ui-status--bad"
                        : "ui-status ui-status--warn"
                    }`}
                  >
                    {ex.severity}
                  </span>
                  <span>{ex.labelKey.replace("vpcr.exception.", "")}</span>
                  {ex.runItemId && (
                    <span className="text-[var(--shell-text-muted)]">
                      {t("financeVendorPaymentRun.closurePanel.itemPrefix", {
                        id: ex.runItemId.slice(-8),
                      })}
                    </span>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--shell-border-subtle)]">
        {canManualClose && (
          <form action={closeVendorPaymentRunManuallyAction.bind(null, runId)} className="inline-flex flex-wrap items-center gap-2">
            <Input
              type="text"
              name="resolution_note"
              required
              placeholder={t("financeVendorPaymentRun.closurePanel.manualClosePlaceholder")} className="w-56 text-sm"
             />
            <button
              type="submit"
              className="rounded-[5px] border border-[var(--shell-border-strong)] bg-[var(--color-neutral-100)] px-4 py-2 text-sm font-medium text-[var(--shell-text-primary)]"
            >
              {t("financeVendorPaymentRun.closurePanel.manualCloseAction")}
            </button>
          </form>
        )}
        {canReopen && (
          <form action={reopenVendorPaymentRunAction.bind(null, runId)}>
            <button
              type="submit"
              className="rounded-[5px] border border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-4 py-2 text-sm font-medium text-[var(--status-warn-fg)]"
            >
              {t("financeVendorPaymentRun.closurePanel.reopenAction")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
