import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getResidualRiskRegisterAction } from "@/lib/legal/actions";
import { LegalRisksAdminClient } from "./LegalRisksAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.risks.title",
    "legal.settings.adminUi.pages.risks.description",
  );
}

export default async function LegalRisksAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string; status?: string; severity?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const statusFilter = params.status ?? null;
  const severityFilter = params.severity ?? null;
  const risks = await getResidualRiskRegisterAction(jurisdictionFilter, statusFilter, severityFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.residualRisks")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.riskCategory")}, {t("legal.settings.riskSeverity")}, {t("legal.settings.riskStatus")}
      </p>
      <LegalRisksAdminClient risks={risks} jurisdictionFilter={jurisdictionFilter} statusFilter={statusFilter} severityFilter={severityFilter} />
    </div>
  );
}
