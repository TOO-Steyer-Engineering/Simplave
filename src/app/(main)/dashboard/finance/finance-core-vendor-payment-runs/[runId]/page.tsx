import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import {
  getVendorPaymentRunById,
  getVendorPaymentRunItems,
} from "@/lib/company/vendor-payment-run-service";
import { getReconciliationRunSummary } from "@/lib/company/vendor-payment-run-reconciliation";
import { getLastExportForRun } from "@/lib/company/vendor-payment-run-export";
import { computeVendorPaymentRunReconciliationClosure } from "@/lib/company/vendor-payment-run-reconciliation-closure";
import { loadVendorPaymentRunExceptions } from "@/lib/company/vendor-payment-run-exceptions";
import { computeVendorPaymentRunFinalization } from "@/lib/company/vendor-payment-run-finalization";
import { getVendorPaymentRunLifecycleSummary } from "@/lib/company/vendor-payment-run-lifecycle-summary";
import {
  getVendorPaymentRunGapFlags,
  getVendorPaymentRunOpsIndicators,
} from "@/lib/company/vendor-payment-run-reporting";
import { getCompanyBankAccountById } from "@/lib/company/company-banking";
import { getVendorPaymentGovernancePolicy } from "@/lib/company/vendor-payment-governance";
import {
  loadApprovalsForRun,
  resolveActorRoleCodes,
} from "@/lib/company/vendor-payment-governance-service";
import { computeReadinessForAccount } from "@/lib/company/company-bank-readiness";
import { getCapabilitiesForBankAccount } from "@/lib/company/company-bank-capabilities";
import { Routes } from "@/lib/routes";
import { VendorPaymentRunOperationsSummaryCard } from "@/components/company/VendorPaymentRunOperationsSummaryCard";
import { VendorPaymentRunOperationsHint } from "@/components/company/VendorPaymentRunOperationsHint";
import { VendorPaymentRunDetailClient } from "./VendorPaymentRunDetailClient";
import { VendorPaymentRunGovernancePanel } from "@/components/company/VendorPaymentRunGovernancePanel";
import { buildVendorPaymentGovernanceAuditabilitySnapshot } from "@/lib/company/vendor-payment-governance-auditability";

export default async function VendorPaymentRunDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const urlParams = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { runId } = await params;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const [run, items, bankAccount] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, runId),
    getVendorPaymentRunItems(supabase, tenantId, runId),
    (async () => {
      const r = await getVendorPaymentRunById(supabase, tenantId, runId);
      if (!r) return null;
      return getCompanyBankAccountById(supabase, tenantId, r.bankAccountId);
    })(),
  ]);

  if (!run) notFound();

  const { t } = await getServerTranslator();
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, tenantId));

  const [capabilities, lastExport, lastSepaExport, reconciliationSummary] = await Promise.all([
    bankAccount ? getCapabilitiesForBankAccount(supabase, bankAccount.id) : Promise.resolve(null),
    getLastExportForRun(supabase, tenantId, runId),
    getLastExportForRun(supabase, tenantId, runId, "sepa_credit_transfer_pain_001_001_03_prepared"),
    getReconciliationRunSummary(supabase, tenantId, runId, items.map((i) => i.id)),
  ]);

  const exceptions = await loadVendorPaymentRunExceptions(
    supabase,
    tenantId,
    runId,
    run,
    items,
    reconciliationSummary
  );
  const closureResult = computeVendorPaymentRunReconciliationClosure({
    run: {
      status: run.status,
      executionStatus: run.executionStatus,
      manualClosedAt: run.manualClosedAt,
      manualClosedBy: run.manualClosedBy,
      manualCloseResolutionNote: run.manualCloseResolutionNote,
    },
    items,
    reconciliationSummary,
    hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
    hasUnmatchedFeedback: false,
  });
  const finalizationResult = computeVendorPaymentRunFinalization({
    run: {
      status: run.status,
      executionStatus: run.executionStatus,
      finalizedAt: run.finalizedAt,
      submissionReference: run.submissionReference,
    },
    items,
    closureStatus: closureResult.status,
    hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
    unreconciledCount: reconciliationSummary.unreconciledCount,
  });
  const readiness = bankAccount ? computeReadinessForAccount(bankAccount, capabilities) : null;
  const isPreparedOnly = readiness?.exportProfile.status === "warning" && readiness?.exportProfile.reasons.includes("prepared_only");

  const hasExecutionOutcome =
    reconciliationSummary.confirmedCount > 0 ||
    reconciliationSummary.failedCount > 0 ||
    reconciliationSummary.returnedCount > 0;
  const gapContext = {
    hasExportArtifact: !!(lastExport || lastSepaExport),
    closureStatus: closureResult.status,
    finalizationStatus: finalizationResult.status,
    canFinalize: finalizationResult.canFinalize,
    exceptionCount: exceptions.length,
    hasSubmissionConfirmation: reconciliationSummary.hasSubmissionConfirmation,
    hasExecutionOutcome,
  };
  const lifecycleContext = {
    hasExportArtifact: !!(lastExport || lastSepaExport),
    hasApprovedSepaExport: lastSepaExport?.approvalStatus === "approved",
    sepaGovernanceForExecution: lastSepaExport
      ? { approvalStatus: lastSepaExport.approvalStatus, isReleased: lastSepaExport.isReleased }
      : null,
    items,
    closureStatus: closureResult.status,
    finalizationStatus: finalizationResult.status,
    canFinalize: finalizationResult.canFinalize,
    exceptionCount: exceptions.length,
    hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
  };
  const lifecycleSummary = getVendorPaymentRunLifecycleSummary(run, lifecycleContext);
  const gapFlags = getVendorPaymentRunGapFlags(run, gapContext);
  const opsIndicators = getVendorPaymentRunOpsIndicators(run, gapContext);
  const submissionState =
    run.bankSubmissionStatus === "submitted_manually"
      ? "Manuell eingereicht"
      : run.executionStatus === "not_submitted"
        ? "Nicht eingereicht"
        : "Eingereicht";
  const totalAmount = items.reduce((sum, i) => sum + (i.itemStatus === "included" || i.itemStatus === "exported" ? i.amountGross : 0), 0);

  let governancePolicy: Awaited<ReturnType<typeof getVendorPaymentGovernancePolicy>> | null = null;
  let governanceApprovals: Awaited<ReturnType<typeof loadApprovalsForRun>> = [];
  if (lastSepaExport && user?.id) {
    const [approvals, roleCodes] = await Promise.all([
      loadApprovalsForRun(supabase, tenantId, runId, lastSepaExport.id),
      resolveActorRoleCodes(supabase),
    ]);
    governanceApprovals = approvals;
    governancePolicy = getVendorPaymentGovernancePolicy({
      run: {
        id: run.id,
        tenantId: run.tenantId,
        status: run.status,
        bankAccountId: run.bankAccountId,
        exportProfileCode: run.exportProfileCode,
        approvalStatus: run.approvalStatus,
        bankSubmissionStatus: run.bankSubmissionStatus,
        finalizedAt: run.finalizedAt,
      },
      totalAmount,
      exportArtifactType: lastSepaExport.exportArtifactType,
      exportApprovalStatus: lastSepaExport.approvalStatus,
      exportIsReleased: lastSepaExport.isReleased,
      tenantId,
      actor: { userId: user.id, roleCodes },
      existingApprovals: approvals.map((a) => ({
        approvalScope: a.approvalScope,
        approvalStage: a.approvalStage,
        actorUserId: a.actorUserId,
        decision: a.decision,
        exportId: a.exportId,
      })),
      exportId: lastSepaExport.id,
    });
  }

  const auditabilitySnapshot = buildVendorPaymentGovernanceAuditabilitySnapshot({
    run,
    lastExport,
    lastSepaExport,
    approvals: governanceApprovals,
    governancePolicy,
  });

  let governanceActorDisplayNames: Record<string, string> = {};
  if (governanceApprovals.length > 0) {
    const actorIds = [...new Set(governanceApprovals.map((a) => a.actorUserId))];
    const { data: actorProfiles } = await supabase.from("profiles").select("id, email").in("id", actorIds);
    governanceActorDisplayNames = Object.fromEntries(
      (actorProfiles ?? []).map((p) => [
        p.id,
        (p.email ?? "").trim() || `…${p.id.slice(0, 8)}`,
      ])
    );
  }

  const vendorIds = [...new Set(items.map((i) => i.payeeVendorId))];
  const { data: vendorsData } = vendorIds.length > 0
    ? await supabase.schema("finance").from("vendors").select("id, name").in("id", vendorIds)
    : { data: [] as { id: string; name: string }[] | null };
  const vendorNames: Record<string, string> = Object.fromEntries(
    (vendorsData ?? []).map((v) => [v.id, v.name])
  );

  const { data: allVendors } = await supabase
    .schema("finance")
    .from("vendors")
    .select("id, name")
    .eq("status", "active")
    .order("name")
    .limit(500);
  const vendorsForSelect = (allVendors ?? []) as { id: string; name: string }[];

  const statusLabels: Record<string, string> = {
    draft: t("financeVendorPaymentRun.statusDraft"),
    validated: t("financeVendorPaymentRun.statusValidated"),
    exported: t("financeVendorPaymentRun.statusExported"),
    cancelled: t("financeVendorPaymentRun.statusCancelled"),
  };

  return (
    <div className="space-y-4">
      {urlParams.ok && (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {urlParams.ok === "validated" && t("financeVendorPaymentRun.validateAction")}
          {urlParams.ok === "export_generated" && t("financeVendorPaymentRun.exportGenerated")}
          {urlParams.ok === "export_approved" && "Export genehmigt."}
          {urlParams.ok === "export_rejected" && "Export abgelehnt."}
          {urlParams.ok === "submitted_manually" && "Manuell eingereicht."}
          {urlParams.ok === "exported" && t("financeVendorPaymentRun.exportMarkAction")}
          {urlParams.ok === "cancelled" && t("financeVendorPaymentRun.cancelAction")}
          {urlParams.ok === "submitted" && t("financeVendorPaymentRun.submitRunAction")}
          {urlParams.ok === "run_executed" && t("financeVendorPaymentRun.markRunExecutedAction")}
          {urlParams.ok === "reversed" && t("financeVendorPaymentRun.reverseRunAction")}
          {urlParams.ok === "reconciliation_event_added" && "Reconciliation-Ereignis hinzugefügt."}
          {urlParams.ok === "item_outcome_added" && "Item-Outcome hinzugefügt."}
          {urlParams.ok === "submission_confirmation_added" && "Submission-Bestätigung hinzugefügt."}
          {urlParams.ok === "manual_closed" && "Run manuell geschlossen."}
          {urlParams.ok === "reopened" && "Run wieder geöffnet."}
          {urlParams.ok === "finalized" && "Run finalisiert."}
          {urlParams.ok === "finalization_reopened" && "Finalisierung aufgehoben."}
          {urlParams.ok?.startsWith("bank_feedback_imported") && `Import erfolgreich (${urlParams.ok.split("count=")[1] ?? "0"} Events).`}
        </div>
      )}
      {urlParams.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {urlParams.error === "noExportArtifact"
            ? t("financeVendorPaymentRun.noExportArtifact")
            : urlParams.error === "reversalReasonRequired"
              ? t("financeVendorPaymentRun.reversalReasonRequired")
              : urlParams.error === "failureReasonRequired"
                ? t("financeVendorPaymentRun.failureReasonRequired")
                : urlParams.error === "executionSubmitGovernanceBlocked"
                  ? t("financeVendorPaymentRun.executionSubmitGovernanceBlocked")
                  : decodeURIComponent(urlParams.error)}
        </div>
      )}

      <div className="flex items-center gap-3">
        <Link href={Routes.finance.vendorPaymentRuns} className="text-sm text-[var(--shell-text-secondary)] hover:underline">
          ← {t("financeVendorPaymentRun.title")}
        </Link>
      </div>

      <div>
        <p id="finance-vendor-payment-run-detail-heading" className="text-2xl font-semibold">
          {t("financeVendorPaymentRun.runDetailTitle", { runNumber: run.runNumber })}
        </p>
        <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{t("financeVendorPaymentRun.subtitle")}</p>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("financeVendorPaymentRun.operationsHubRole")}</p>
      </div>

      <section
        className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/70 px-4 py-3"
        aria-labelledby="finance-vpr-ap-handover-heading"
      >
        <h2
          id="finance-vpr-ap-handover-heading"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("financeVendorPaymentRun.apHandoverTitle")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--shell-text-secondary)]">
          {t("financeVendorPaymentRun.apHandoverBody")}
        </p>
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.apHandoverDeepLinkNote")}</p>
        <div className="mt-3">
          <Link
            href={Routes.finance.accountsPayable}
            className="inline-flex items-center rounded-[5px] border border-[var(--theme-brand-callout-border)] bg-[var(--shell-card-bg)] px-3 py-1.5 text-sm font-medium text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/40"
          >
            {t("financeVendorPaymentRun.apHandoverLinkAccountsPayable")}
          </Link>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.runNumber")}</h3>
          <p className="mt-1 font-medium">{run.runNumber}</p>
        </div>
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.status")}</h3>
          <p className="mt-1">
            <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
              run.status === "draft" ? "bg-[var(--color-neutral-100)]" :
              run.status === "validated" ? "bg-[var(--status-warn-bg)]" :
              run.status === "exported" ? "bg-[var(--status-ok-bg)]" :
              "bg-[var(--status-bad-bg)]"
            }`}>
              {statusLabels[run.status] ?? run.status}
            </span>
          </p>
        </div>
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.bankAccount")}</h3>
          <p className="mt-1">{bankAccount?.accountLabel ?? `…${run.bankAccountId.slice(-8)}`}</p>
          {bankAccount && <p className="text-xs text-[var(--shell-text-muted)] mt-0.5">…{bankAccount.iban.slice(-4)}</p>}
        </div>
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.exportProfile")}</h3>
          <p className="mt-1">{run.exportProfileCode ?? "—"}</p>
        </div>
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.executionDate")}</h3>
          <p className="mt-1">{run.executionDate ?? "—"}</p>
        </div>
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.totalAmount")}</h3>
          <p className="mt-1">{fmt.currency(totalAmount, run.currencyCode)}</p>
          <p className="text-xs text-[var(--shell-text-muted)] mt-0.5">{items.length} {t("financeVendorPaymentRun.itemsCount").toLowerCase()}</p>
        </div>
        <div className="ui-section p-4">
          <h3 className="text-xs font-medium text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.lastUpdate")}</h3>
          <p className="mt-1">{fmt.dateTime(run.updatedAt)}</p>
        </div>
      </div>

      {isPreparedOnly && (
        <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
          {t("financeVendorPaymentRun.preparedOnlyHint")}
        </div>
      )}

      <VendorPaymentRunOperationsSummaryCard
        lifecycleBucket={lifecycleSummary.lifecycleBucket}
        closureStatus={closureResult.status}
        finalizationStatus={finalizationResult.status}
        executionStatus={run.executionStatus}
        submissionState={submissionState}
        exceptionCount={exceptions.length}
        gapFlags={gapFlags}
        opsIndicators={opsIndicators}
      />
      <VendorPaymentRunOperationsHint />

      {lastSepaExport && governancePolicy && (
        <VendorPaymentRunGovernancePanel policy={governancePolicy} approvals={governanceApprovals} />
      )}

      <VendorPaymentRunDetailClient
        run={run}
        items={items.map((i) => ({
          ...i,
          amountFormatted: fmt.currency(i.amountGross, i.currencyCode),
          payeeVendorName: vendorNames[i.payeeVendorId] ?? i.payeeVendorId,
        }))}
        bankAccountId={run.bankAccountId}
        totalAmountFormatted={fmt.currency(totalAmount, run.currencyCode)}
        readiness={readiness ? {
          vendorPayments: readiness.vendorPayments,
          exportProfile: readiness.exportProfile,
        } : null}
        lastExport={lastExport}
        lastSepaExport={lastSepaExport}
        vendors={vendorsForSelect}
        reconciliationSummary={reconciliationSummary}
        closureStatus={closureResult.status}
        closureReasonCodes={closureResult.reasonCodes}
        exceptions={exceptions}
        finalizationStatus={finalizationResult.status}
        finalizationReasons={finalizationResult.reasons}
        canFinalize={finalizationResult.canFinalize}
        canReopenOperationally={finalizationResult.canReopenOperationally}
        isFinalized={!!run.finalizedAt}
        finalizationInfo={
          run.finalizedAt
            ? {
                finalizedAt: run.finalizedAt,
                finalizedBy: run.finalizedBy,
                finalizationNote: run.finalizationNote,
              }
            : null
        }
        itemLabels={Object.fromEntries(
          items.map((i) => [
            i.id,
            `${vendorNames[i.payeeVendorId] ?? i.payeeVendorId} – ${fmt.currency(i.amountGross, i.currencyCode)}`,
          ])
        )}
        governanceApprovals={lastSepaExport ? governanceApprovals : undefined}
        auditabilitySnapshot={auditabilitySnapshot}
        governanceActorDisplayNames={governanceActorDisplayNames}
        showNoSepaExecutionFallback={!lastSepaExport}
      />
    </div>
  );
}
