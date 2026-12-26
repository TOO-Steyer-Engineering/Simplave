import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getPostReviewRevisionDashboardAction, getExternalReviewCyclesAction } from "@/lib/legal/actions";
import { LegalPostReviewRevisionsAdminClient } from "./LegalPostReviewRevisionsAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.postReviewRevisions.title",
    "legal.settings.adminUi.pages.postReviewRevisions.description",
  );
}

export default async function LegalPostReviewRevisionsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string; cycle?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const cycleFilter = params.cycle ?? null;
  const [revisions, cycles] = await Promise.all([
    getPostReviewRevisionDashboardAction(jurisdictionFilter),
    getExternalReviewCyclesAction(jurisdictionFilter),
  ]);

  const filteredRevisions = cycleFilter
    ? revisions.filter((r) => r.reviewCycleId === cycleFilter)
    : revisions;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
                <span className="text-[var(--shell-text-muted)]">|</span>
        <Link href={Routes.legal.admin.externalReview} className="ui-link">
          {t("legal.settings.externalReview")}
        </Link>
      </div>
      <p className="text-2xl font-bold">{t("legal.settings.postReviewRevisions")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.revisionStatus")}, {t("legal.settings.linkedHandoverSnapshot")}
      </p>
      <LegalPostReviewRevisionsAdminClient
        revisions={filteredRevisions}
        cycles={cycles}
        jurisdictionFilter={jurisdictionFilter}
        cycleFilter={cycleFilter}
      />
    </div>
  );
}
