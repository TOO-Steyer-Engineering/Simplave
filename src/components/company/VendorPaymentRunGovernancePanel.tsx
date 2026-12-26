"use client";

/**
 * VPGH-05: Kompaktes Governance-/Approval-Panel für Vendor Payment Runs.
 * Zeigt Dual-Approval-Status, offene Stufe, erfasste Entscheidungen.
 */

import type { VendorPaymentGovernancePolicy } from "@/lib/company/vendor-payment-governance";
import type { VendorPaymentRunApprovalRecord } from "@/lib/company/vendor-payment-governance-service";
import { useT } from "@/i18n/useT";

type Props = {
  policy: VendorPaymentGovernancePolicy;
  approvals: VendorPaymentRunApprovalRecord[];
  blockReasonLabel?: string | null;
  openStageLabel?: string | null;
};

export function VendorPaymentRunGovernancePanel({
  policy,
  approvals,
  blockReasonLabel,
  openStageLabel,
}: Props) {
  const t = useT();

  return (
    <div className="ui-section p-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("company.vendorPaymentGovernance.title")}
      </h3>
      <div className="mt-2 space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[var(--shell-text-muted)]">{t("company.vendorPaymentGovernance.dualApproval")}:</span>
          <span className={policy.requiresDualApproval ? "text-[var(--status-warn-fg)]" : "text-[var(--shell-text-secondary)]"}>
            {policy.requiresDualApproval ? t("company.vendorPaymentGovernance.yes") : t("company.vendorPaymentGovernance.no")}
          </span>
        </div>
        {policy.openApprovalStage && (
          <div className="flex items-center gap-2">
            <span className="text-[var(--shell-text-muted)]">{t("company.vendorPaymentGovernance.openStage")}:</span>
            <span className="font-medium">
              {openStageLabel ??
                (policy.openApprovalStage === "first"
                  ? t("company.vendorPaymentGovernance.openStageFirst")
                  : policy.openApprovalStage === "second"
                    ? t("company.vendorPaymentGovernance.openStageSecond")
                    : policy.openApprovalStage)}
            </span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <span className="text-[var(--shell-text-muted)]">{t("company.vendorPaymentGovernance.approvalsCount")}:</span>
          <span>{approvals.filter((a) => a.decision === "approved").length}</span>
        </div>
        {policy.actorAlreadyApprovedStage && !policy.actorCanApprove && (
          <p className="text-[var(--status-warn-fg)]">
            {t("company.vendorPaymentGovernance.secondApproverRequired")}
          </p>
        )}
        {policy.blockReason && !policy.actorCanApprove && (
          <p className="text-[var(--status-warn-fg)]">
            {blockReasonLabel ??
              (policy.blockReason === "vpgm.runFinalized"
                ? t("company.vendorPaymentGovernance.blockRunFinalized")
                : policy.blockReason === "vpgm.exportRejected"
                  ? t("company.vendorPaymentGovernance.blockExportRejected")
                  : policy.blockReason === "vpgm.actorNotAllowedForApproval"
                    ? t("company.vendorPaymentGovernance.blockActorNotAllowed")
                    : policy.blockReason === "vpgm.actorAlreadyApprovedStage"
                      ? t("company.vendorPaymentGovernance.blockActorAlreadyApprovedStage")
                      : policy.blockReason === "vpgm.secondApproverRequired"
                        ? t("company.vendorPaymentGovernance.secondApproverRequired")
                        : policy.blockReason)}
          </p>
        )}
        {approvals.length > 0 && (
          <div className="mt-2 pt-2 border-t border-[var(--shell-border-subtle)]">
            <span className="text-[var(--shell-text-muted)] block mb-1">{t("company.vendorPaymentGovernance.signedBy")}:</span>
            <ul className="space-y-0.5">
              {approvals
                .filter((a) => a.decision === "approved")
                .map((a) => (
                  <li key={a.id} className="flex gap-2">
                    <span className="text-[var(--shell-text-muted)]">{a.approvalStage}:</span>
                    <span>{a.actorUserId.slice(0, 8)}… ({a.actorRoleCode})</span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
