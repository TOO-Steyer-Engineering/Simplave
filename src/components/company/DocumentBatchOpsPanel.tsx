"use client";

import { useState } from "react";
import { useT } from "@/i18n/useT";
import {
  checkRetryEligibility,
  checkPreviewRegenerationEligibility,
  checkRevisionBackfillEligibility,
  checkStatusRepairEligibility,
  aggregateBatchResults,
  createBatchResult,
  type BatchEligibilityInput,
  type BatchOperationType,
} from "@/lib/company/document-batch-ops";
import {
  diagnoseDocumentHealth,
  type DocumentHealthInput,
} from "@/lib/company/document-ops";

export type DocumentBatchItem = BatchEligibilityInput & DocumentHealthInput;

type Props = {
  documents: DocumentBatchItem[];
  canManage: boolean;
};

const OPERATIONS: { key: BatchOperationType; i18nKey: string; requiresManage: boolean }[] = [
  { key: "retry_failed_sends", i18nKey: "company.batchOps.operations.retryFailedSends", requiresManage: false },
  { key: "regenerate_previews", i18nKey: "company.batchOps.operations.regeneratePreviews", requiresManage: false },
  { key: "backfill_revisions", i18nKey: "company.batchOps.operations.backfillRevisions", requiresManage: true },
  { key: "repair_statuses", i18nKey: "company.batchOps.operations.repairStatuses", requiresManage: true },
];

export function DocumentBatchOpsPanel({ documents, canManage }: Props) {
  const t = useT();
  const [selectedOp, setSelectedOp] = useState<BatchOperationType | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const diagnostics = documents.map((doc) => diagnoseDocumentHealth(doc));
  const unhealthyCount = diagnostics.filter((d) => !d.isHealthy).length;

  function getEligibility(op: BatchOperationType) {
    const checker = {
      retry_failed_sends: checkRetryEligibility,
      regenerate_previews: checkPreviewRegenerationEligibility,
      backfill_revisions: checkRevisionBackfillEligibility,
      repair_statuses: checkStatusRepairEligibility,
      rebuild_execution_metadata: checkRetryEligibility,
    }[op];
    const results = documents.map((doc) => checker(doc));
    return aggregateBatchResults(op, results);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium mb-3">{t("company.batchOps.title")}</h3>

        <div className="mb-4 flex items-center gap-4 text-sm">
          <span>{t("company.batchOps.totalDocuments")}: {documents.length}</span>
          <span className={unhealthyCount > 0 ? "text-[var(--status-warn-fg)]" : "text-[var(--status-ok-fg)]"}>
            {t("company.batchOps.unhealthy")}: {unhealthyCount}
          </span>
          <button
            type="button"
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            className="ui-link text-xs"
          >
            {showDiagnostics ? t("configureDatabase.docker.hide") : t("company.batchOps.showDiagnostics")}
          </button>
        </div>

        {showDiagnostics && (
          <div className="mb-4 rounded-lg border bg-[var(--color-neutral-100)] p-3 text-xs space-y-1 max-h-48 overflow-auto">
            {diagnostics.filter((d) => !d.isHealthy).map((d) => (
              <div key={d.documentId} className="flex gap-2">
                <span className="font-mono text-[var(--shell-text-muted)]">{d.documentId.slice(0, 8)}</span>
                <span className="text-[var(--status-warn-fg)]">{d.issues.map((i) => i.key).join(", ")}</span>
              </div>
            ))}
            {unhealthyCount === 0 && (
              <div className="text-[var(--status-ok-fg)]">{t("company.batchOps.allHealthy")}</div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {OPERATIONS.map((op) => {
            const blocked = op.requiresManage && !canManage;
            const isSelected = selectedOp === op.key;
            return (
              <button
                key={op.key}
                type="button"
                disabled={blocked}
                onClick={() => setSelectedOp(isSelected ? null : op.key)}
                className={`rounded-lg border px-3 py-2 text-sm text-left ${
                  isSelected ? "border-transparent bg-[var(--theme-tint)]" :
                  blocked ? "border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] text-[var(--shell-text-muted)] cursor-not-allowed" :
                  "border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"
                }`}
              >
                <div className="font-medium">{t(op.i18nKey)}</div>
                {blocked && <div className="text-xs text-[var(--shell-text-muted)]">{t("company.batchOps.requiresManage")}</div>}
                {op.requiresManage && !blocked && <div className="text-xs text-[var(--status-warn)]">{t("company.batchOps.destructive")}</div>}
              </button>
            );
          })}
        </div>

        {selectedOp && (() => {
          const { eligible, ineligible } = getEligibility(selectedOp);
          return (
            <div className="mt-4 rounded-lg border bg-[var(--color-neutral-100)] p-3 text-sm">
              <h4 className="font-medium mb-2">{t("company.batchOps.preview")}</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="text-[var(--status-ok-fg)]">{t("company.batchOps.eligible")}: {eligible.length}</div>
                <div className="text-[var(--shell-text-muted)]">{t("company.batchOps.ineligible")}: {ineligible.length}</div>
              </div>
              {ineligible.length > 0 && (
                <div className="mt-2 text-xs text-[var(--shell-text-muted)] max-h-24 overflow-auto">
                  {ineligible.slice(0, 5).map((r) => (
                    <div key={r.documentId}>{r.documentId.slice(0, 8)}: {r.reason}</div>
                  ))}
                  {ineligible.length > 5 && <div>…+{ineligible.length - 5}</div>}
                </div>
              )}
              {eligible.length > 0 && (
                <div className="mt-3 p-2 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-xs text-[var(--status-warn-fg)]">
                  {t("company.batchOps.confirmHint")}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
