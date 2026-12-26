import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import {
  getHandoverDashboardAction,
  getExternalReviewCyclesAction,
  getCounselFeedbackRegisterAction,
  getPostReviewRevisionDashboardAction,
  getLegalDecisionLogAction,
  getReleaseRiskAcceptanceRegisterAction,
  getLegalReleaseControlDashboardAction,
} from "@/lib/legal/actions";
import { LegalHandoverAdminClient } from "./LegalHandoverAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.handover.title",
    "legal.settings.adminUi.pages.handover.description",
  );
}

const JURISDICTION_ORDER = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

export default async function LegalHandoverAdminPage() {
  const { t } = await getServerTranslator();
  const [items, externalCycles, counselFeedback, postReviewRevisions, decisions, riskAcceptances, releaseControl] = await Promise.all([
    getHandoverDashboardAction(),
    getExternalReviewCyclesAction(null),
    getCounselFeedbackRegisterAction(null, null, null, null),
    getPostReviewRevisionDashboardAction(null),
    getLegalDecisionLogAction(null, null, null),
    getReleaseRiskAcceptanceRegisterAction(null, null),
    getLegalReleaseControlDashboardAction(),
  ]);
  const byJur = Object.fromEntries(items.map((s) => [s.jurisdictionCode, s]));
  const openFeedbackCount = counselFeedback.filter((f) => f.status === "open").length;
  const implementedCount = counselFeedback.filter((f) => f.status === "implemented").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
                <span className="text-[var(--shell-text-muted)]">|</span>
        <Link href={Routes.legal.admin.externalReview} className="ui-link">
          {t("legal.settings.externalReview")}
        </Link>
      </div>
      <p className="text-2xl font-bold">{t("legal.settings.handover")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.handoverStatus")}, {t("legal.settings.createHandoverSnapshot")}
      </p>
      <LegalHandoverAdminClient
        items={JURISDICTION_ORDER.map((code) => byJur[code] ?? {
          jurisdictionCode: code,
          handoverStatus: "not_ready",
          requiredSignoffsApproved: false,
          openBlockingIssuesCount: 0,
          openBlockingResidualRisksCount: 0,
          preLegalFreezeSnapshotPresent: false,
          latestHandoverSnapshotId: null,
        })}
      />

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h2 className="mb-3 text-lg font-medium">{t("legal.settings.externalReview")} – {t("legal.settings.postReviewRevisions")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{t("legal.settings.externalReviewCycle")}</h3>
            <p className="mt-1 text-2xl font-bold">{externalCycles.length}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">
              {externalCycles.filter((c) => c.cycleStatus === "feedback_received" || c.cycleStatus === "resolution_in_progress").length} in Bearbeitung
            </p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{t("legal.settings.counselFeedback")}</h3>
            <p className="mt-1 text-2xl font-bold">{counselFeedback.length} total</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{openFeedbackCount} offen, {implementedCount} umgesetzt</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{t("legal.settings.postReviewRevisions")}</h3>
            <p className="mt-1 text-2xl font-bold">{postReviewRevisions.length}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">
              {postReviewRevisions.filter((r) => r.revisionStatus === "re_handover_ready" || r.revisionStatus === "re_handed_over").length} bereit/übergeben
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Link href={Routes.legal.admin.externalReview} className="text-sm ui-link">
            → {t("legal.settings.externalReview")}
          </Link>
          <Link href={Routes.legal.admin.counselFeedback} className="text-sm ui-link">
            → {t("legal.settings.counselFeedback")}
          </Link>
          <Link href={Routes.legal.admin.postReviewRevisions} className="text-sm ui-link">
            → {t("legal.settings.postReviewRevisions")}
          </Link>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h2 className="mb-3 text-lg font-medium">{t("legal.settings.releaseControl")} – {t("legal.settings.decisions")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{t("legal.settings.releaseControl")}</h3>
            <p className="mt-1 text-2xl font-bold">{releaseControl.filter((r) => r.releaseStatus === "released").length} released</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{releaseControl.filter((r) => r.releaseStatus === "releasable" || r.releaseStatus === "releasable_with_accepted_risks").length} releasable</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{t("legal.settings.decisions")}</h3>
            <p className="mt-1 text-2xl font-bold">{decisions.length}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{decisions.filter((d) => d.decisionStatus === "approved").length} approved</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-[var(--shell-text-secondary)]">{t("legal.settings.releaseRisks")}</h3>
            <p className="mt-1 text-2xl font-bold">{riskAcceptances.length}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{riskAcceptances.filter((r) => r.acceptanceStatus === "accepted_for_release").length} accepted</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Link href={Routes.legal.admin.releaseControl} className="text-sm ui-link">
            → {t("legal.settings.releaseControl")}
          </Link>
          <Link href={Routes.legal.admin.decisions} className="text-sm ui-link">
            → {t("legal.settings.decisions")}
          </Link>
          <Link href={Routes.legal.admin.releaseRisks} className="text-sm ui-link">
            → {t("legal.settings.releaseRisks")}
          </Link>
        </div>
      </div>
    </div>
  );
}
