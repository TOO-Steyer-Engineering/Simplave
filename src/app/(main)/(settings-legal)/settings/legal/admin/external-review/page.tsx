import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getExternalReviewCyclesAction } from "@/lib/legal/actions";
import { LegalExternalReviewAdminClient } from "./LegalExternalReviewAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.externalReview.title",
    "legal.settings.adminUi.pages.externalReview.description",
  );
}

export default async function LegalExternalReviewAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const cycles = await getExternalReviewCyclesAction(jurisdictionFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.externalReview")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.externalReviewCycle")}, {t("legal.settings.externalCounselName")}, {t("legal.settings.externalCounselFirm")}
      </p>
      <LegalExternalReviewAdminClient cycles={cycles} jurisdictionFilter={jurisdictionFilter} />
    </div>
  );
}
