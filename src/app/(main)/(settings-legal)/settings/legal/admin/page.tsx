import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { CardShell } from "@/lib/ui/card-shell";
import {
  getLegalOpsDashboardAction,
  getLegalDraftingProgressMatrixAction,
  getLegalSourceCoverageAction,
  getLegalOpenIssuesAction,
  getLegalReviewStagingDashboardAction,
  getLegalInternalQADashboardAction,
  getLegalConsistencyDashboardAction,
  getPreLegalFreezeDashboardAction,
  getHandoverDashboardAction,
  getResidualRiskRegisterAction,
  getExternalReviewCyclesAction,
  getCounselFeedbackRegisterAction,
  getPostReviewRevisionDashboardAction,
  getLegalDecisionLogAction,
  getCounselReviewClosureDashboardAction,
  getReleaseRiskAcceptanceRegisterAction,
  getLegalReleaseControlDashboardAction,
  getTenantLegalRuntimeStatusAction,
  getTenantLegalAcceptanceBacklogAction,
  getLegalRuntimeHealthDashboardAction,
} from "@/lib/legal/actions";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.admin.title",
    "legal.settings.adminUi.pages.admin.description",
  );
}

const PACK_STATUS_KEYS: Record<string, string> = {
  draft: "legal.settings.contentPackStatusDraft",
  in_progress: "legal.settings.contentPackStatusInProgress",
  review: "legal.settings.contentPackStatusReview",
  ready_for_legal_review: "legal.settings.contentPackStatusReadyForLegalReview",
};

const RELEASE_STATUS_KEYS: Record<string, string> = {
  not_ready: "legal.settings.releaseReadinessNotReady",
  partially_ready: "legal.settings.releaseReadinessPartiallyReady",
  ready_for_legal_review: "legal.settings.releaseReadinessReadyForLegalReview",
};

const COMPLETENESS_KEYS: Record<string, string> = {
  missing: "legal.settings.completenessMissing",
  partial: "legal.settings.completenessPartial",
  complete: "legal.settings.completenessComplete",
};

async function LegalAdminP15Summary() {
  const { t } = await getServerTranslator();
  const [progress, coverage, issues, staging, qaResults, consistencyItems, preLegalFreezeItems, handoverItems, residualRisks, externalCycles, counselFeedback, postReviewRevisions, decisions, counselClosures, releaseControl, runtimeStatus, acceptanceBacklog, runtimeHealth] = await Promise.all([
    getLegalDraftingProgressMatrixAction(),
    getLegalSourceCoverageAction(null, null),
    getLegalOpenIssuesAction(null, null, null),
    getLegalReviewStagingDashboardAction(),
    getLegalInternalQADashboardAction(null),
    getLegalConsistencyDashboardAction(null),
    getPreLegalFreezeDashboardAction(),
    getHandoverDashboardAction(),
    getResidualRiskRegisterAction(null, "open", null),
    getExternalReviewCyclesAction(null),
    getCounselFeedbackRegisterAction(null, null, null, null),
    getPostReviewRevisionDashboardAction(null),
    getLegalDecisionLogAction(null, null, null),
    getCounselReviewClosureDashboardAction(null),
    getLegalReleaseControlDashboardAction(),
    getTenantLegalRuntimeStatusAction(null),
    getTenantLegalAcceptanceBacklogAction(null, null),
    getLegalRuntimeHealthDashboardAction(null),
  ]);
  const blockingCount = issues.filter((i) => i.blockingForReview).length;
  const avgProgress = progress.length ? Math.round(progress.reduce((s, p) => s + p.progressPercent, 0) / progress.length) : 0;
  const avgCoverage = coverage.length ? Math.round(coverage.reduce((s, c) => s + c.coveragePercent, 0) / coverage.length) : 0;
  const qaFailCount = qaResults.filter((r) => r.status === "fail").length;
  const consistencyFailCount = consistencyItems.filter((c) => c.severity === "fail" && c.status === "open").length;
  const preLegalFrozenCount = preLegalFreezeItems.filter((p) => p.preLegalFreezeStatus === "pre_legal_frozen").length;
  const handoverReadyCount = handoverItems.filter((h) => h.handoverStatus === "ready_for_handover").length;
  const handedOverCount = handoverItems.filter((h) => h.handoverStatus === "handed_over_for_legal_review").length;
  const requiredSignoffsApprovedCount = handoverItems.filter((h) => h.requiredSignoffsApproved).length;
  const openBlockingRisksCount = residualRisks.filter((r) => r.status === "open" && (r.severity === "high" || r.severity === "critical")).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CardShell className="p-4">
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.drafting")}</h3>
          <p className="mt-1 text-2xl font-bold">{avgProgress}%</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.progressPercent")}</p>
        </CardShell>
        <CardShell className="p-4">
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.sourceCoverage")}</h3>
          <p className="mt-1 text-2xl font-bold">{avgCoverage}%</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.coveragePercent")}</p>
        </CardShell>
        <CardShell className="p-4">
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.openIssues")}</h3>
          <p className="mt-1 text-2xl font-bold">{issues.length}</p>
          {blockingCount > 0 && (
            <p className="text-xs text-[var(--status-warn-fg)]">
              {blockingCount} {t("legal.settings.blockingForReview")}
            </p>
          )}
        </CardShell>
        <CardShell className="p-4">
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.reviewStaging")}</h3>
          <p className="mt-1 text-sm font-medium">
            {staging.filter((s) => s.stageStatus === "frozen_for_legal_review").length} / {staging.length} frozen
          </p>
        </CardShell>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href={Routes.legal.admin.qa}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.internalQa")}</h3>
          <p className="mt-1 text-2xl font-bold">{qaFailCount} fail</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.internalQaStatus")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.consistency}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.consistency")}</h3>
          <p className="mt-1 text-2xl font-bold">{consistencyFailCount} fail</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.consistencyFindings")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.preLegalFreeze}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.preLegalFreeze")}</h3>
          <p className="mt-1 text-2xl font-bold">{preLegalFrozenCount} / {preLegalFreezeItems.length} frozen</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.preLegalFreezeStatus")}</p>
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href={Routes.legal.admin.handover}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.handoverReadinessSummary")}</h3>
          <p className="mt-1 text-2xl font-bold">{handoverReadyCount} ready / {handedOverCount} handed over</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.handoverStatus")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.signoffs}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.requiredSignoffsSummary")}</h3>
          <p className="mt-1 text-2xl font-bold">{requiredSignoffsApprovedCount} / {handoverItems.length} approved</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.signoffs")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.risks}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.residualRiskSummary")}</h3>
          <p className="mt-1 text-2xl font-bold">{openBlockingRisksCount} open blocking</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.residualRisks")}</p>
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href={Routes.legal.admin.externalReview}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.externalReview")}</h3>
          <p className="mt-1 text-2xl font-bold">{externalCycles.length} cycles</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.externalReviewCycle")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.counselFeedback}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.counselFeedback")}</h3>
          <p className="mt-1 text-2xl font-bold">{counselFeedback.length} items</p>
          <p className="text-xs ui-text-muted">{counselFeedback.filter((f) => f.status === "open").length} open</p>
        </Link>
        <Link
          href={Routes.legal.admin.postReviewRevisions}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.postReviewRevisions")}</h3>
          <p className="mt-1 text-2xl font-bold">{postReviewRevisions.length} revisions</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.revisionStatus")}</p>
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href={Routes.legal.admin.decisions}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.decisions")}</h3>
          <p className="mt-1 text-2xl font-bold">{decisions.length}</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.decisionStatus")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.counselClosure}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.counselClosure")}</h3>
          <p className="mt-1 text-2xl font-bold">{counselClosures.length} closures</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.closureStatus")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.releaseControl}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.releaseControl")}</h3>
          <p className="mt-1 text-2xl font-bold">{releaseControl.filter((r) => r.releaseStatus === "released").length} released</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.releaseStatus")}</p>
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href={Routes.legal.admin.runtime}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.runtime")}</h3>
          <p className="mt-1 text-2xl font-bold">{runtimeStatus.filter((r) => r.releaseStatus === "active").length} active</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.runtimeAssignments")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.runtimeAcceptance}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.runtimeAcceptance")}</h3>
          <p className="mt-1 text-2xl font-bold">{acceptanceBacklog.reduce((s, b) => s + b.usersPendingAcceptance, 0)} pending</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.acceptanceBacklog")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.runtimeHealth}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.runtimeHealth")}</h3>
          <p className="mt-1 text-2xl font-bold">{runtimeHealth.filter((h) => h.severity === "critical").length} critical</p>
          <p className="text-xs ui-text-muted">{t("legal.settings.healthCheck")}</p>
        </Link>
        <Link
          href={Routes.legal.admin.operationsDiagnostics}
          className="ui-card ui-card-hover p-4"
        >
          <h3 className="text-sm font-medium ui-text-muted">{t("legal.settings.operationsDiagnostics")}</h3>
          <p className="mt-1 text-xs ui-text-muted">{t("legal.settings.operationsDiagnosticsCardHint")}</p>
        </Link>
      </div>
    </div>
  );
}

export default async function LegalAdminPage() {
  const { t } = await getServerTranslator();
  const dashboard = await getLegalOpsDashboardAction();

  return (
    <div className="space-y-6">
      <p className="text-2xl font-bold">{t("legal.settings.title")} – Admin</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href={Routes.legal.admin.documents}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.admin.documents")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.glossary}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.glossary")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.templates}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.templates")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.publisher}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.admin.publisher")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.thirdParty}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">Third-Party Notices</span>
        </Link>
        <Link
          href={Routes.legal.admin.sources}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.admin.sources")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.reviewPackages}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.admin.reviewPackages")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.drafting}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.admin.drafting")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.issues}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.admin.issues")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.qa}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.internalQa")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.consistency}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.consistency")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.preLegalFreeze}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.preLegalFreeze")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.handover}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.handover")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.signoffs}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.signoffs")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.risks}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.residualRisks")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.externalReview}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.externalReview")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.counselFeedback}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.counselFeedback")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.postReviewRevisions}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.postReviewRevisions")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.decisions}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.decisions")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.counselClosure}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.counselClosure")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.releaseRisks}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.releaseRisks")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.releaseControl}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.releaseControl")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.runtime}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.runtime")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.runtimeAcceptance}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.runtimeAcceptance")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.runtimeHealth}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.runtimeHealth")}</span>
        </Link>
        <Link
          href={Routes.legal.admin.operationsDiagnostics}
          className="ui-card ui-card-hover p-4 transition hover:shadow"
        >
          <span className="font-medium">{t("legal.settings.operationsDiagnostics")}</span>
        </Link>
      </div>

      <LegalAdminP15Summary />

      <div>
        <h2 className="mb-3 text-lg font-medium">{t("legal.settings.contentPack")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {dashboard.map((item) => (
            <Link
              key={item.jurisdictionCode}
              href={Routes.legal.admin.documents}
              className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 shadow-sm transition hover:border-input dark:hover:border-gray-600"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{item.jurisdictionCode}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-xs ${
                    item.releaseReadinessStatus === "ready_for_legal_review"
                      ? "ui-status ui-status--ok"
                      : item.releaseReadinessStatus === "partially_ready"
                        ? "ui-status ui-status--warn"
                        : "ui-status ui-status--bad"
                  }`}
                >
                  {t(RELEASE_STATUS_KEYS[item.releaseReadinessStatus] ?? item.releaseReadinessStatus)}
                </span>
              </div>
              <p className="mt-1 text-xs ui-text-muted">
                {t("legal.settings.contentPackStatus")}: {t(PACK_STATUS_KEYS[item.packStatus] ?? item.packStatus)}
              </p>
              <p className="mt-1 text-xs ui-text-muted">
                {t("legal.settings.completeness")}: {item.documentCompleteness.filter((d) => d.status === "complete").length}/{item.documentCompleteness.length} {t("legal.settings.completenessComplete")}
              </p>
              {item.glossaryCompleteness.status !== "complete" && (
                <p className="mt-1 text-xs text-[var(--status-warn-fg)]">
                  {t("legal.settings.glossary")}: {t(COMPLETENESS_KEYS[item.glossaryCompleteness.status])}
                </p>
              )}
              {item.usesLicenseFallback && (
                <p className="mt-1 text-xs text-[var(--status-warn-fg)]">
                  {t("legal.settings.usesLicenseFallback")}
                </p>
              )}
              {item.missingDocumentKinds.length > 0 && (
                <p className="mt-1 text-xs text-[var(--status-bad-fg)]">
                  {t("legal.settings.missingDocumentKinds")}: {item.missingDocumentKinds.join(", ")}
                </p>
              )}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
