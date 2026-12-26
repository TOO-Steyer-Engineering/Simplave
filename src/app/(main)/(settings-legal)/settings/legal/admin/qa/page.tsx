import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getLegalInternalQADashboardAction } from "@/lib/legal/actions";
import { LegalQAAdminClient } from "./LegalQAAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.qa.title",
    "legal.settings.adminUi.pages.qa.description",
  );
}

export default async function LegalQAAdminPage() {
  const { t } = await getServerTranslator();
  const qaResults = await getLegalInternalQADashboardAction(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.internalQa")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.internalQaStatus")}, {t("legal.settings.productionStatus")}, {t("legal.settings.qaStatus")}
      </p>
      <LegalQAAdminClient qaResults={qaResults} />
    </div>
  );
}
