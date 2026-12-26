import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getLegalReleaseControlDashboardAction } from "@/lib/legal/actions";
import { LegalReleaseControlAdminClient } from "./LegalReleaseControlAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.releaseControl.title",
    "legal.settings.adminUi.pages.releaseControl.description",
  );
}

const JURISDICTION_ORDER = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

export default async function LegalReleaseControlAdminPage() {
  const { t } = await getServerTranslator();
  const items = await getLegalReleaseControlDashboardAction();
  const byJur = Object.fromEntries(items.map((s) => [s.jurisdictionCode, s]));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.releaseControl")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.releaseStatus")}, {t("legal.settings.requiredDocsPublished")}, {t("legal.settings.counselClosureSatisfied")}
      </p>
      <LegalReleaseControlAdminClient
        items={JURISDICTION_ORDER.map((code) => byJur[code] ?? {
          jurisdictionCode: code,
          releaseStatus: "not_releasable",
          requiredDocsPublished: false,
          internalQAPassed: false,
          counselClosureSatisfied: false,
          blockingResidualRisksCount: 0,
          acceptedResidualRisksCount: 0,
          latestReleaseSnapshotId: null,
        })}
      />
    </div>
  );
}
