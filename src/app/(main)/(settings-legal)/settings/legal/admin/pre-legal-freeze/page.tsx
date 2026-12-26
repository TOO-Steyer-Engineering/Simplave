import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getPreLegalFreezeDashboardAction } from "@/lib/legal/actions";
import { LegalPreLegalFreezeAdminClient } from "./LegalPreLegalFreezeAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.preLegalFreeze.title",
    "legal.settings.adminUi.pages.preLegalFreeze.description",
  );
}

const JURISDICTION_ORDER = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

export default async function LegalPreLegalFreezeAdminPage() {
  const { t } = await getServerTranslator();
  const statusItems = await getPreLegalFreezeDashboardAction();
  const byJur = Object.fromEntries(statusItems.map((s) => [s.jurisdictionCode, s]));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.preLegalFreeze")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.preLegalFreezeStatus")}, {t("legal.settings.createPreLegalFreezeSnapshot")}
      </p>
      <LegalPreLegalFreezeAdminClient
        items={JURISDICTION_ORDER.map((code) => byJur[code] ?? {
          jurisdictionCode: code,
          preLegalFreezeStatus: "not_ready",
          coveragePercent: 0,
          blockingIssuesCount: 0,
          failConsistencyFindingsCount: 0,
          requiredDocsQAPassed: false,
          latestFreezeSnapshotId: null,
        })}
      />
    </div>
  );
}
