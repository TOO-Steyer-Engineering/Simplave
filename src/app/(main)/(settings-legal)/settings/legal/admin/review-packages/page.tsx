import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import {
  getAllLegalReviewPackagesAction,
  getHandoverDashboardAction,
  getJurisdictionSignoffsAction,
  getResidualRiskRegisterAction,
} from "@/lib/legal/actions";
import { LegalReviewPackagesAdminClient } from "./LegalReviewPackagesAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.reviewPackages.title",
    "legal.settings.adminUi.pages.reviewPackages.description",
  );
}

export default async function LegalReviewPackagesAdminPage() {
  const { t } = await getServerTranslator();
  const [packages, freezeSnapshots, handoverItems, signoffs, residualRisks] = await Promise.all([
    getAllLegalReviewPackagesAction(),
    (async () => {
      const c = await createClient();
      const { data } = await c
        .schema("legal")
        .from("legal_review_freeze_snapshots")
        .select("id, jurisdiction_code, snapshot_label, created_at")
        .order("created_at", { ascending: false });
      return data ?? [];
    })(),
    getHandoverDashboardAction(),
    getJurisdictionSignoffsAction(null),
    getResidualRiskRegisterAction(null, null, null),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.admin.reviewPackages")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.reviewPackage")}: Publisher-Profil, Dokumente mit{" "}
        {t("legal.settings.sectionCompleteness")}, Glossar, Quellen,{" "}
        {t("legal.settings.openIssues")}, Release Readiness.
      </p>
      <LegalReviewPackagesAdminClient
        packages={packages}
        freezeSnapshots={freezeSnapshots}
        handoverByJur={Object.fromEntries(handoverItems.map((h) => [h.jurisdictionCode, h]))}
        signoffs={signoffs}
        residualRisksByJur={Object.fromEntries(
          [...new Set(residualRisks.map((r) => r.jurisdictionCode))].map((jur) => [
            jur,
            residualRisks.filter((r) => r.jurisdictionCode === jur),
          ])
        )}
      />
    </div>
  );
}
