import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import {
  getLegalDraftingProgressMatrixAction,
  getLegalSourceCoverageAction,
  getLegalOpenIssuesAction,
} from "@/lib/legal/actions";
import { LegalDraftingAdminClient } from "./LegalDraftingAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.drafting.title",
    "legal.settings.adminUi.pages.drafting.description",
  );
}

export default async function LegalDraftingAdminPage() {
  const { t } = await getServerTranslator();
  const [progress, coverage, issues] = await Promise.all([
    getLegalDraftingProgressMatrixAction(),
    getLegalSourceCoverageAction(null, null),
    getLegalOpenIssuesAction(null, null, null),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.admin.drafting")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.draftingStatus")}, {t("legal.settings.progressPercent")},{" "}
        {t("legal.settings.coveragePercent")}, {t("legal.settings.openIssues")}
      </p>
      <LegalDraftingAdminClient
        progress={progress}
        coverage={coverage}
        openIssues={issues.filter((i) => i.status !== "resolved" && i.status !== "wont_fix")}
      />
    </div>
  );
}
