import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getCounselReviewClosureDashboardAction, getExternalReviewCyclesAction } from "@/lib/legal/actions";
import { LegalCounselClosureAdminClient } from "./LegalCounselClosureAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.counselClosure.title",
    "legal.settings.adminUi.pages.counselClosure.description",
  );
}

export default async function LegalCounselClosureAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const [closures, cycles] = await Promise.all([
    getCounselReviewClosureDashboardAction(jurisdictionFilter),
    getExternalReviewCyclesAction(jurisdictionFilter),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
                <span className="text-[var(--shell-text-muted)]">|</span>
        <Link href={Routes.legal.admin.externalReview} className="ui-link">
          {t("legal.settings.externalReview")}
        </Link>
      </div>
      <p className="text-2xl font-bold">{t("legal.settings.counselClosure")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.closureStatus")}, {t("legal.settings.closedBy")}, {t("legal.settings.closedAt")}
      </p>
      <LegalCounselClosureAdminClient closures={closures} cycles={cycles} jurisdictionFilter={jurisdictionFilter} />
    </div>
  );
}
