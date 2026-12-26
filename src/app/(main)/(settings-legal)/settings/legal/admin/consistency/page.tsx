import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getLegalConsistencyDashboardAction } from "@/lib/legal/actions";
import { LegalConsistencyAdminClient } from "./LegalConsistencyAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.consistency.title",
    "legal.settings.adminUi.pages.consistency.description",
  );
}

export default async function LegalConsistencyAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const findings = await getLegalConsistencyDashboardAction(jurisdictionFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.consistency")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.consistencyFindings")}
      </p>
      <LegalConsistencyAdminClient findings={findings} jurisdictionFilter={jurisdictionFilter} />
    </div>
  );
}
