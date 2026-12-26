"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import { useT } from "@/i18n/useT";
import type { VendorPaymentRun, VendorPaymentRunItem, VendorPaymentRunExport } from "@/lib/company/vendor-payment-run-types";
import type { ReconciliationRunSummary } from "@/lib/company/vendor-payment-run-reconciliation-types";
import { ReconciliationPanel } from "./ReconciliationPanel";
import { BankFeedbackImportPanel } from "./BankFeedbackImportPanel";
import { ClosureExceptionsPanel } from "./ClosureExceptionsPanel";
import { FinalizationPanel } from "./FinalizationPanel";
import Link from "next/link";
import type { ReadinessBucket } from "@/lib/company/company-bank-readiness";
import { Routes } from "@/lib/routes";
import {
  validateVendorPaymentRunAction,
  markVendorPaymentRunExportedAction,
  cancelVendorPaymentRunAction,
  removeItemFromVendorPaymentRunAction,
  addItemToVendorPaymentRunAction,
  generateVendorPaymentRunExportAction,
  submitVendorPaymentRunAction,
  markVendorPaymentRunItemExecutedAction,
  markVendorPaymentRunItemFailedAction,
  markVendorPaymentRunExecutedAction,
  reverseVendorPaymentRunAction,
  approveVendorPaymentRunExportAction,
  rejectVendorPaymentRunExportAction,
  markVendorPaymentRunSubmittedManuallyAction,
} from "../actions";
import {
  isVendorPaymentRunExecutionLocked,
  canSubmitVendorPaymentRun,
  canMarkVendorPaymentRunExecuted,
  canReverseVendorPaymentRun,
  deriveVendorPaymentRunExecutionSummary,
} from "@/lib/company/vendor-payment-run-execution-lifecycle";
import type { VendorPaymentRunApprovalRecord } from "@/lib/company/vendor-payment-governance-service";
import type { VendorPaymentGovernanceAuditabilitySnapshot } from "@/lib/company/vendor-payment-governance-auditability";
import { VendorPaymentRunGovernanceTimeline } from "@/components/company/VendorPaymentRunGovernanceTimeline";
import { VendorPaymentGovernanceAuditabilityPanel } from "@/components/company/VendorPaymentGovernanceAuditabilityPanel";
type ItemWithMeta = VendorPaymentRunItem & { amountFormatted: string; payeeVendorName: string };

import type {
  ReconciliationClosureStatus,
  ReconciliationClosureReasonCode,
} from "@/lib/company/vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunException } from "@/lib/company/vendor-payment-run-exceptions";
import type {
  VendorPaymentRunFinalizationStatus,
  VendorPaymentRunFinalizationReasonCode,
} from "@/lib/company/vendor-payment-run-finalization";
import type { VendorPaymentRunExecutionStatus } from "@/lib/company/vendor-payment-run-types";

const EXECUTION_STATUS_I18N: Record<VendorPaymentRunExecutionStatus, string> = {
  not_submitted: "financeVendorPaymentRun.executionStatusNotSubmitted",
  submitted: "financeVendorPaymentRun.executionStatusSubmitted",
  partially_executed: "financeVendorPaymentRun.executionStatusPartiallyExecuted",
  executed: "financeVendorPaymentRun.executionStatusExecuted",
  failed: "financeVendorPaymentRun.executionStatusFailed",
  reversed: "financeVendorPaymentRun.executionStatusReversed",
};

type Props = {
  run: VendorPaymentRun;
  items: ItemWithMeta[];
  bankAccountId: string;
  totalAmountFormatted: string;
  readiness: { vendorPayments: ReadinessBucket; exportProfile: ReadinessBucket } | null;
  lastExport: VendorPaymentRunExport | null;
  lastSepaExport: VendorPaymentRunExport | null;
  vendors: { id: string; name: string }[];
  reconciliationSummary: ReconciliationRunSummary;
  itemLabels: Record<string, string>;
  closureStatus: ReconciliationClosureStatus;
  closureReasonCodes: ReconciliationClosureReasonCode[];
  exceptions: VendorPaymentRunException[];
  finalizationStatus: VendorPaymentRunFinalizationStatus;
  finalizationReasons: VendorPaymentRunFinalizationReasonCode[];
  canFinalize: boolean;
  canReopenOperationally: boolean;
  isFinalized: boolean;
  finalizationInfo?: {
    finalizedAt: string;
    finalizedBy: string | null;
    finalizationNote: string | null;
  } | null;
  /** VPG1-02: Freigabeereignisse für Run-Timeline */
  governanceApprovals?: VendorPaymentRunApprovalRecord[];
  /** VPGA-01: Einheitliches Auditability-Snapshot (nur abgeleitete Fakten) */
  auditabilitySnapshot: VendorPaymentGovernanceAuditabilitySnapshot;
  governanceActorDisplayNames?: Record<string, string>;
  showNoSepaExecutionFallback?: boolean;
};

export function VendorPaymentRunDetailClient({
  run,
  items,
  bankAccountId,
  totalAmountFormatted,
  readiness,
  lastExport,
  lastSepaExport,
  vendors,
  reconciliationSummary,
  itemLabels,
  closureStatus,
  closureReasonCodes,
  exceptions,
  finalizationStatus,
  finalizationReasons,
  canFinalize,
  canReopenOperationally,
  isFinalized,
  finalizationInfo,
  governanceApprovals,
  auditabilitySnapshot,
  governanceActorDisplayNames,
  showNoSepaExecutionFallback,
}: Props) {
  const t = useT();
  const isDraft = run.status === "draft";
  const isValidated = run.status === "validated";
  const isExecutionLocked = isVendorPaymentRunExecutionLocked(run);
  const sepaGovernance = lastSepaExport
    ? { approvalStatus: lastSepaExport.approvalStatus, isReleased: lastSepaExport.isReleased }
    : null;
  const canSubmit = canSubmitVendorPaymentRun(run, !!(lastExport || lastSepaExport), sepaGovernance);
  const executionSummary = deriveVendorPaymentRunExecutionSummary(items);
  const canMarkExecuted = canMarkVendorPaymentRunExecuted(run, items);
  const canReverse = canReverseVendorPaymentRun(run);
  const validationSummary = run.validationSummaryJson as { ok?: boolean; errors?: string[]; warnings?: string[] } | null;

  return (
    <div className="space-y-6">
      {/* VPGA-01: Explainability; VPGB2: kein dupliziertes Amber-Banner — Gründe in auditabilitySnapshot */}
      <VendorPaymentGovernanceAuditabilityPanel
        snapshot={auditabilitySnapshot}
        showNoSepaExecutionFallback={showNoSepaExecutionFallback}
      />
      {governanceApprovals && governanceApprovals.length > 0 ? (
        <VendorPaymentRunGovernanceTimeline
          approvals={governanceApprovals}
          actorDisplayNames={governanceActorDisplayNames}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {isDraft && (
          <form action={validateVendorPaymentRunAction.bind(null, run.id)}>
            <Button variant="warning" size="sm" type="submit">
              {t("financeVendorPaymentRun.validateAction")}
            </Button>
          </form>
        )}
        {(isValidated || run.status === "exported") && (
          <>
            <form action={generateVendorPaymentRunExportAction.bind(null, run.id, "internal_json_v1")}>
              <Button variant="default" size="sm" type="submit">
                {t("financeVendorPaymentRun.generateExportAction")}
              </Button>
            </form>
            <form action={generateVendorPaymentRunExportAction.bind(null, run.id, "sepa_credit_transfer_pain_001_001_03_prepared")}>
              <Button variant="default" size="sm" type="submit">
                {t("financeVendorPaymentRun.sepaGenerateButton")}
              </Button>
            </form>
          </>
        )}
        {isValidated && (
          <form action={markVendorPaymentRunExportedAction.bind(null, run.id)}>
            <Button variant="success" size="sm" type="submit">
              {t("financeVendorPaymentRun.exportMarkAction")}
            </Button>
          </form>
        )}
        {canSubmit && (
          <form action={submitVendorPaymentRunAction.bind(null, run.id)}>
            <Button variant="default" size="sm" type="submit">
              {t("financeVendorPaymentRun.submitRunAction")}
            </Button>
          </form>
        )}
        {(isValidated || run.status === "exported") && (
          <>
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`${Routes.finance.vendorPaymentRun(run.id)}/export.json`} download />}
            >
              {t("financeVendorPaymentRun.exportDownload")}
            </Button>
            {lastSepaExport?.approvalStatus === "approved" && (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href={`${Routes.finance.vendorPaymentRun(run.id)}/export.xml`} download />}
              >
                {t("financeVendorPaymentRun.sepaDownloadButton")}
              </Button>
            )}
          </>
        )}
        {lastSepaExport?.approvalStatus === "pending" && (
          <>
            <form action={approveVendorPaymentRunExportAction.bind(null, run.id, lastSepaExport.id)}>
              <Button variant="success" size="sm" type="submit">
                {t("financeVendorPaymentRun.sepaApproveButton")}
              </Button>
            </form>
            <form action={rejectVendorPaymentRunExportAction.bind(null, run.id, lastSepaExport.id)}>
              <Button variant="destructive" size="sm" type="submit">
                {t("financeVendorPaymentRun.sepaRejectButton")}
              </Button>
            </form>
          </>
        )}
        {lastSepaExport?.approvalStatus === "approved" && run.bankSubmissionStatus !== "submitted_manually" && (
          <form action={markVendorPaymentRunSubmittedManuallyAction.bind(null, run.id)} className="inline-flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <span className="text-xs text-[var(--shell-text-muted)] sm:sr-only">{t("financeVendorPaymentRun.sepaManualSubmitHint")}</span>
            <Input type="text" name="submission_reference" required placeholder={t("financeVendorPaymentRun.sepaSubmissionRefPlaceholder")} className="w-40 text-sm"  />
            <Input type="text" name="submitted_note" placeholder={t("financeVendorPaymentRun.sepaSubmissionNotePlaceholder")} className="w-32 text-sm"  />
            <Button variant="outline" size="sm" type="submit">
              {t("financeVendorPaymentRun.sepaMarkSubmittedButton")}
            </Button>
          </form>
        )}
        {(isDraft || isValidated) && !isExecutionLocked && (
          <form action={cancelVendorPaymentRunAction.bind(null, run.id)}>
            <Button variant="destructive" size="sm" type="submit">
              {t("financeVendorPaymentRun.cancelAction")}
            </Button>
          </form>
        )}
        {canMarkExecuted && (
          <form action={markVendorPaymentRunExecutedAction.bind(null, run.id)}>
            <Button variant="success" size="sm" type="submit">
              {t("financeVendorPaymentRun.markRunExecutedAction")}
            </Button>
          </form>
        )}
        {canReverse && (
          <ReverseRunForm runId={run.id} />
        )}
      </div>

      {(run.executionStatus !== "not_submitted" || lastExport) && (
        <div className="ui-section p-4">
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">{t("financeVendorPaymentRun.executionPanel")}</h3>
          <div className="mt-2 space-y-2 text-sm">
            <p><span className="font-medium">{t("financeVendorPaymentRun.executionStatus")}:</span> {t(EXECUTION_STATUS_I18N[run.executionStatus] ?? "financeVendorPaymentRun.executionStatusNotSubmitted")}</p>
            {run.submittedAt && <p className="text-[var(--shell-text-secondary)]">{t("financeVendorPaymentRun.submittedAt")}: {run.submittedAt.slice(0, 19).replace("T", " ")}</p>}
            {run.executionReference && <p>{t("financeVendorPaymentRun.executionReference")}: {run.executionReference}</p>}
            {run.executionNote && <p>{t("financeVendorPaymentRun.executionNote")}: {run.executionNote}</p>}
            <p className="text-xs text-[var(--shell-text-muted)]">
              {t("financeVendorPaymentRun.executionCounts")}: {t("financeVendorPaymentRun.executionCountsFormat", {
                pending: executionSummary.pending,
                submitted: executionSummary.submitted,
                executed: executionSummary.executed,
                failed: executionSummary.failed,
                reversed: executionSummary.reversed,
              })}
            </p>
          </div>
          {isExecutionLocked && (
            <p className="mt-2 text-xs text-[var(--status-warn-fg)]">{t("financeVendorPaymentRun.itemCompositionLocked")}</p>
          )}
        </div>
      )}

      {reconciliationSummary && (
        <>
          <ClosureExceptionsPanel
            runId={run.id}
            closureStatus={closureStatus}
            reasonCodes={closureReasonCodes}
            exceptions={exceptions}
            isManuallyClosed={!!run.manualClosedAt}
            canManualClose={
              (run.status === "validated" || run.status === "exported") &&
              !run.manualClosedAt &&
              exceptions.filter((e) => e.severity === "blocker").length === 0
            }
            canReopen={!!run.manualClosedAt}
            manualCloseInfo={
              run.manualClosedAt && run.manualCloseResolutionNote
                ? {
                    closedAt: run.manualClosedAt,
                    closedBy: run.manualClosedBy,
                    resolutionNote: run.manualCloseResolutionNote,
                  }
                : null
            }
          />
          <ReconciliationPanel
            runId={run.id}
            summary={reconciliationSummary}
            itemLabels={itemLabels}
            canEdit={(run.status === "validated" || run.status === "exported") && !isFinalized}
          />
          {(run.status === "validated" || run.status === "exported") && !isFinalized && (
            <BankFeedbackImportPanel
              runId={run.id}
              canImport={run.status === "validated" || run.status === "exported"}
            />
          )}
          <FinalizationPanel
            runId={run.id}
            finalizationStatus={finalizationStatus}
            reasons={finalizationReasons}
            canFinalize={canFinalize}
            canReopenOperationally={canReopenOperationally}
            isFinalized={isFinalized}
            finalizationInfo={finalizationInfo ?? undefined}
          />
        </>
      )}

      {(readiness || lastExport) && (
        <div className="ui-section p-4">
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {readiness ? "Readiness" : ""}{readiness && lastExport ? " / " : ""}{lastExport ? "Export" : ""}
          </h3>
          {lastExport && (
            <div className="mt-2 rounded-[5px] border border-[var(--shell-border-subtle)] p-3 text-xs">
              <p><span className="font-medium">{lastExport.exportArtifactType}</span> – {lastExport.exportFileName}</p>
              <p className="text-[var(--shell-text-muted)] mt-1">
                {lastExport.exportGeneratedAt.slice(0, 19).replace("T", " ")}
                {lastExport.exportChecksumSha256 && ` · SHA256: ${lastExport.exportChecksumSha256.slice(0, 16)}…`}
              </p>
            </div>
          )}
          {readiness && (
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={`rounded px-2 py-0.5 text-xs ${
              readiness.vendorPayments.status === "ready" ? "bg-[var(--status-ok-bg)]" :
              readiness.vendorPayments.status === "warning" ? "bg-[var(--status-warn-bg)]" :
              "bg-[var(--color-neutral-100)]"
            }`}>
              Vendor Payments: {readiness.vendorPayments.status}
            </span>
            <span className={`rounded px-2 py-0.5 text-xs ${
              readiness.exportProfile.status === "ready" ? "bg-[var(--status-ok-bg)]" :
              readiness.exportProfile.status === "warning" ? "bg-[var(--status-warn-bg)]" :
              "bg-[var(--color-neutral-100)]"
            }`}>
              Export: {readiness.exportProfile.status}
              {readiness.exportProfile.reasons.includes("prepared_only") && " (prepared_only)"}
            </span>
          </div>
          )}
        </div>
      )}

      {validationSummary && (
        <div className={`rounded-[5px] border p-4 ${
          validationSummary.ok
            ? "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]"
            : "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]"
        }`}>
          <h3 className="text-sm font-medium">{t("financeVendorPaymentRun.validationTitle")}</h3>
          {validationSummary.ok ? (
            <p className="mt-1 text-sm text-[var(--status-ok-fg)]">
              {t("financeVendorPaymentRun.validationAllPassed")}
            </p>
          ) : (
            <ul className="mt-2 list-inside list-disc text-sm text-[var(--status-bad-fg)]">
              {(validationSummary.errors ?? []).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
          {(validationSummary.warnings?.length ?? 0) > 0 && (
            <ul className="mt-2 list-inside list-disc text-sm text-[var(--status-warn-fg)]">
              {(validationSummary.warnings ?? []).map((w, i) => (
                <li key={i}>{w === "exportProfilePreparedOnly" ? t("financeVendorPaymentRun.preparedOnlyHint") : w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="ui-section overflow-hidden">
        <h3 className="border-b border-[var(--shell-border-subtle)] px-4 py-3 text-sm font-medium">
          {t("financeVendorPaymentRun.itemsCount")} — {totalAmountFormatted}
        </h3>
        <table className="w-full text-sm">
          <thead className="ui-thead text-left text-xs font-medium">
            <tr>
              <th className="px-4 py-3">{t("financeVendorPaymentRun.payeeVendor")}</th>
              <th className="px-4 py-3">{t("financeVendorPaymentRun.amountGross")}</th>
              <th className="px-4 py-3">{t("financeVendorPaymentRun.paymentReference")}</th>
              <th className="px-4 py-3">{t("financeVendorPaymentRun.remittanceText")}</th>
              {run.executionStatus !== "not_submitted" ? <th className="px-4 py-3">{t("financeVendorPaymentRun.executionStatus")}</th> : null}
              {isDraft && !isExecutionLocked && <th className="px-4 py-3"></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--shell-border-subtle)]">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    4 +
                    (run.executionStatus !== "not_submitted" ? 1 : 0) +
                    (isDraft && !isExecutionLocked ? 1 : 0)
                  }
                  className="px-4 py-8 text-center text-[var(--shell-text-muted)]"
                >
                  {t("financeVendorPaymentRun.noItemsEmpty")}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <ItemRow
                  key={item.id}
                  run={run}
                  item={item}
                  isDraft={isDraft}
                  isExecutionLocked={isExecutionLocked}
                  t={t}
                  markItemExecuted={markVendorPaymentRunItemExecutedAction}
                  markItemFailed={markVendorPaymentRunItemFailedAction}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {isDraft && !isExecutionLocked && (
        <div className="ui-section">
          <h3 className="text-sm font-medium">{t("financeVendorPaymentRun.addItem")}</h3>
          <AddItemForm runId={run.id} currencyCode={run.currencyCode} vendors={vendors} />
        </div>
      )}
    </div>
  );
}

function ItemRow({
  run,
  item,
  isDraft,
  isExecutionLocked,
  t,
  markItemExecuted,
  markItemFailed,
}: {
  run: VendorPaymentRun;
  item: ItemWithMeta;
  isDraft: boolean;
  isExecutionLocked: boolean;
  t: (key: string) => string;
  markItemExecuted: (runId: string, itemId: string, formData?: FormData) => Promise<void>;
  markItemFailed: (runId: string, itemId: string, formData: FormData) => Promise<void>;
}) {
  const showExecutionColumn = run.executionStatus !== "not_submitted";
  const canMarkItemExecuted = (run.executionStatus === "submitted" || run.executionStatus === "partially_executed")
    && (item.itemStatus === "included" || item.itemStatus === "exported")
    && item.executionStatus === "submitted";
  const canMarkItemFailed = canMarkItemExecuted;

  return (
    <tr className="ui-row-hover">
      <td className="px-4 py-3">{item.payeeVendorName}</td>
      <td className="px-4 py-3">{item.amountFormatted}</td>
      <td className="px-4 py-3">{item.paymentReference ?? "—"}</td>
      <td className="px-4 py-3">{item.remittanceText ?? "—"}</td>
      {showExecutionColumn && (
        <td className="px-4 py-3">
          <span className="rounded px-2 py-0.5 text-xs bg-[var(--color-neutral-100)]">{item.executionStatus ?? "pending"}</span>
          {item.failureReason && <span className="ml-1 text-[var(--status-bad-fg)] text-xs">{item.failureReason}</span>}
          {canMarkItemExecuted && (
            <div className="mt-1 flex flex-wrap gap-2">
              <form action={markItemExecuted.bind(null, run.id, item.id)} className="inline">
                <Button variant="outline" size="sm" type="submit">
                  {t("financeVendorPaymentRun.markItemExecutedAction")}
                </Button>
              </form>
              <form action={markItemFailed.bind(null, run.id, item.id)} className="inline flex items-center gap-1">
                <Input
                  type="text"
                  name="failure_reason"
                  required
                  placeholder={t("financeVendorPaymentRun.failureReasonPlaceholder")} className="w-32 text-xs"
                 />
                <Button variant="destructive" size="sm" type="submit">
                  {t("financeVendorPaymentRun.markItemFailedAction")}
                </Button>
              </form>
            </div>
          )}
        </td>
      )}
      {isDraft && !isExecutionLocked && (
        <td className="px-4 py-3">
          <form action={removeItemFromVendorPaymentRunAction.bind(null, run.id, item.id)}>
            <Button variant="destructive" size="sm" type="submit">
              {t("financeVendorPaymentRun.removeItem")}
            </Button>
          </form>
        </td>
      )}
    </tr>
  );
}

function ReverseRunForm({ runId }: { runId: string }) {
  const t = useT();
  return (
    <form action={reverseVendorPaymentRunAction.bind(null, runId)} className="inline-flex items-center gap-2">
      <Input
        type="text"
        name="reversal_reason"
        required
        placeholder={t("financeVendorPaymentRun.reversalReasonPlaceholder")} className="w-40 text-sm"
       />
      <Button variant="destructive" size="sm" type="submit">
        {t("financeVendorPaymentRun.reverseRunAction")}
      </Button>
    </form>
  );
}

function AddItemForm({
  runId,
  currencyCode,
  vendors,
}: {
  runId: string;
  currencyCode: string;
  vendors: { id: string; name: string }[];
}) {
  const t = useT();
  return (
    <form action={addItemToVendorPaymentRunAction.bind(null, runId)} className="mt-4 space-y-3">
      <input type="hidden" name="currency_code" value={currencyCode} />
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="block text-xs font-medium">{t("financeVendorPaymentRun.payeeVendor")} *</label>
          <NativeSelect
            name="payee_vendor_id"
            required
            className="mt-1 w-full"
          >
            <option value="">— Auswählen —</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label className="block text-xs font-medium">{t("financeVendorPaymentRun.amountGross")} *</label>
          <Input
            type="number"
            name="amount_gross"
            required
            step="0.01"
            min="0.01" className="mt-1 w-full text-sm"
           />
        </div>
        <div>
          <label className="block text-xs font-medium">{t("financeVendorPaymentRun.paymentReference")}</label>
          <Input
            type="text"
            name="payment_reference" className="mt-1 w-full text-sm"
           />
        </div>
        <div>
          <label className="block text-xs font-medium">{t("financeVendorPaymentRun.remittanceText")}</label>
          <Input
            type="text"
            name="remittance_text" className="mt-1 w-full text-sm"
           />
        </div>
      </div>
      <Button variant="outline" size="sm" type="submit">
        {t("financeVendorPaymentRun.addItem")}
      </Button>
    </form>
  );
}
