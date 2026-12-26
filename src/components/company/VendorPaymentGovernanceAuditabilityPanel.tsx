"use client";

/**
 * VPGA-01: Explainability layer — derived snapshot only, no second persisted truth.
 */

import type { VendorPaymentGovernanceAuditabilitySnapshot } from "@/lib/company/vendor-payment-governance-auditability";
import { useT } from "@/i18n/useT";

type Props = {
  snapshot: VendorPaymentGovernanceAuditabilitySnapshot;
  /** When no SEPA export: short note for execution-submit fallback (JSON path without SEPA guard). */
  showNoSepaExecutionFallback?: boolean;
};

const STATE_BADGE: Record<string, string> = {
  satisfied: "ui-status ui-status--ok",
  missing: "ui-status ui-status--warn",
  rejected: "ui-status ui-status--bad",
  not_applicable: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
};

export function VendorPaymentGovernanceAuditabilityPanel({ snapshot, showNoSepaExecutionFallback }: Props) {
  const t = useT();
  const { executionSubmit, milestones } = snapshot;

  return (
    <div className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("financeVendorPaymentRun.auditability.panelTitle")}
      </h3>
      <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("financeVendorPaymentRun.auditability.panelIntro")}</p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] text-[var(--shell-text-muted)]">
              <th className="py-2 pr-2 font-medium">{t("financeVendorPaymentRun.auditability.colCheck")}</th>
              <th className="py-2 font-medium">{t("financeVendorPaymentRun.auditability.colState")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--shell-border-subtle)]">
            {milestones.map((m) => (
              <tr key={m.id}>
                <td className="py-2 pr-2 text-[var(--shell-text-primary)]">{t(m.labelKey)}</td>
                <td className="py-2">
                  <span
                    className={`inline-block rounded px-2 py-0.5 font-medium ${STATE_BADGE[m.state] ?? STATE_BADGE.missing}`}
                  >
                    {t(`financeVendorPaymentRun.auditability.state.${m.state}`)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-3 py-2">
        <p className="text-xs font-medium text-[var(--shell-text-primary)]">
          {t("financeVendorPaymentRun.auditability.executionSubmitHeading")}
        </p>
        {executionSubmit.eligible ? (
          <p className="mt-1 text-xs text-[var(--status-ok-fg)]">{t(executionSubmit.readyKey)}</p>
        ) : (
          <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-[var(--status-warn-fg)]">
            {executionSubmit.blockReasonKeys.map((k) => (
              <li key={k}>{t(k)}</li>
            ))}
          </ul>
        )}
      </div>

      {!snapshot.inputs.sepaExportPresent && showNoSepaExecutionFallback ? (
        <p className="mt-3 text-xs text-[var(--shell-text-secondary)]">
          {t("financeVendorPaymentRun.auditability.noSepaExecutionFallback")}
        </p>
      ) : null}
    </div>
  );
}
