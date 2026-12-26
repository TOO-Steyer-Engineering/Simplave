"use client";

/**
 * VPG1-02 / VPGB2: Run-lokale Freigabeereignisse — keine globale Audit-Zentrale.
 */

import type { VendorPaymentRunApprovalRecord } from "@/lib/company/vendor-payment-governance-service";
import { useT } from "@/i18n/useT";

type Props = {
  approvals: VendorPaymentRunApprovalRecord[];
  /** VPGA: Anzeigenamen aus profiles.email, falls geladen */
  actorDisplayNames?: Record<string, string>;
};

function actorLabel(id: string, names: Record<string, string> | undefined): string {
  const n = names?.[id]?.trim();
  return n || `…${id.slice(0, 8)}`;
}

export function VendorPaymentRunGovernanceTimeline({ approvals, actorDisplayNames }: Props) {
  const t = useT();
  if (approvals.length === 0) return null;

  const sorted = [...approvals].sort(
    (a, b) => new Date(a.decidedAt).getTime() - new Date(b.decidedAt).getTime()
  );

  return (
    <div className="ui-section p-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("financeVendorPaymentRun.governanceTimelineTitle")}
      </h3>
      <ul className="mt-3 space-y-2 text-xs">
        {sorted.map((a) => {
          const scopeKey = `financeVendorPaymentRun.governanceScopeLabels.${a.approvalScope}`;
          const stageKey = `financeVendorPaymentRun.governanceStageLabels.${a.approvalStage}`;
          const scopeLabel = t(scopeKey);
          const stageLabel = t(stageKey);
          return (
            <li
              key={a.id}
              className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-3 py-2"
            >
              <div className="flex flex-wrap gap-x-2 gap-y-1 text-[var(--shell-text-secondary)]">
                <span className="font-medium">{a.decidedAt.slice(0, 19).replace("T", " ")}</span>
                <span className="text-[var(--shell-text-muted)]">
                  {scopeLabel === scopeKey ? a.approvalScope : scopeLabel} ·{" "}
                  {stageLabel === stageKey ? a.approvalStage : stageLabel}
                </span>
                <span
                  className={
                    a.decision === "approved"
                      ? "text-[var(--status-ok-fg)]"
                      : "text-[var(--status-bad-fg)]"
                  }
                >
                  {t("financeVendorPaymentRun.governanceTimelineDecision")}: {a.decision}
                </span>
              </div>
              <p className="mt-0.5 text-[var(--shell-text-secondary)]">
                {actorLabel(a.actorUserId, actorDisplayNames)} · {a.actorRoleCode}
              </p>
              {a.decisionNote ? (
                <p className="mt-1 text-[var(--shell-text-secondary)]">{a.decisionNote}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
