import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getReleaseRiskAcceptanceRegisterAction, getResidualRiskRegisterAction } from "@/lib/legal/actions";
import { LegalReleaseRisksAdminClient } from "./LegalReleaseRisksAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.releaseRisks.title",
    "legal.settings.adminUi.pages.releaseRisks.description",
  );
}

export default async function LegalReleaseRisksAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string; status?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const statusFilter = params.status ?? null;
  const [acceptances, residualRisks] = await Promise.all([
    getReleaseRiskAcceptanceRegisterAction(jurisdictionFilter, statusFilter),
    getResidualRiskRegisterAction(jurisdictionFilter, "open", null),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
                <span className="text-[var(--shell-text-muted)]">|</span>
        <Link href={Routes.legal.admin.risks} className="ui-link">
          {t("legal.settings.residualRisks")}
        </Link>
      </div>
      <p className="text-2xl font-bold">{t("legal.settings.releaseRisks")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.acceptanceStatus")}, {t("legal.settings.blocksRelease")}
      </p>
      <LegalReleaseRisksAdminClient
        acceptances={acceptances}
        residualRisks={residualRisks}
        jurisdictionFilter={jurisdictionFilter}
        statusFilter={statusFilter}
      />
    </div>
  );
}
