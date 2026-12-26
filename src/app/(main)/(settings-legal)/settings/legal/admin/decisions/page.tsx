import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getLegalDecisionLogAction } from "@/lib/legal/actions";
import { LegalDecisionsAdminClient } from "./LegalDecisionsAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.decisions.title",
    "legal.settings.adminUi.pages.decisions.description",
  );
}

export default async function LegalDecisionsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string; type?: string; status?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const typeFilter = params.type ?? null;
  const statusFilter = params.status ?? null;
  const decisions = await getLegalDecisionLogAction(jurisdictionFilter, typeFilter, statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.decisions")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.decisionType")}, {t("legal.settings.decisionStatus")}, {t("legal.settings.decidedBy")}
      </p>
      <LegalDecisionsAdminClient
        decisions={decisions}
        jurisdictionFilter={jurisdictionFilter}
        typeFilter={typeFilter}
        statusFilter={statusFilter}
      />
    </div>
  );
}
