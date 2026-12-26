import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getLegalOpenIssuesAction } from "@/lib/legal/actions";
import { LegalIssuesAdminClient } from "./LegalIssuesAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.issues.title",
    "legal.settings.adminUi.pages.issues.description",
  );
}

export default async function LegalIssuesAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string; status?: string; priority?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const issues = await getLegalOpenIssuesAction(
    params.jurisdiction ?? null,
    params.status ?? null,
    params.priority ?? null
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.admin.issues")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.issueCategory")}, {t("legal.settings.priority")},{" "}
        {t("legal.settings.issueStatus")}, {t("legal.settings.blockingForReview")},{" "}
        {t("legal.settings.sourceGap")}
      </p>
      <LegalIssuesAdminClient
        issues={issues}
        jurisdictionFilter={params.jurisdiction ?? null}
        statusFilter={params.status ?? null}
        priorityFilter={params.priority ?? null}
      />
    </div>
  );
}
