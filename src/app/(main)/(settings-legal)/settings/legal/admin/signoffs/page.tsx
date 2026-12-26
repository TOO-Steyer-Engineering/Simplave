import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getJurisdictionSignoffsAction } from "@/lib/legal/actions";
import { LegalSignoffsAdminClient } from "./LegalSignoffsAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.signoffs.title",
    "legal.settings.adminUi.pages.signoffs.description",
  );
}

export default async function LegalSignoffsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const signoffs = await getJurisdictionSignoffsAction(jurisdictionFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.signoffs")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.signoffRole")}, {t("legal.settings.signoffStatus")}
      </p>
      <LegalSignoffsAdminClient signoffs={signoffs} jurisdictionFilter={jurisdictionFilter} />
    </div>
  );
}
