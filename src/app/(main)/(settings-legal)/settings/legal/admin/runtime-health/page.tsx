import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getLegalRuntimeHealthDashboardAction } from "@/lib/legal/actions";
import { LegalRuntimeHealthAdminClient } from "./LegalRuntimeHealthAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.runtimeHealth.title",
    "legal.settings.adminUi.pages.runtimeHealth.description",
  );
}

export default async function LegalRuntimeHealthAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tenant?: string; severity?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const tenantFilter = params.tenant ?? null;
  const severityFilter = params.severity ?? null;

  const items = await getLegalRuntimeHealthDashboardAction(tenantFilter);

  const filtered = severityFilter
    ? items.filter((i) => i.severity === severityFilter)
    : items;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.runtimeHealth")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.healthCheck")}, {t("legal.settings.staleAssignment")}, {t("legal.settings.missingActiveDocs")}
      </p>
      <LegalRuntimeHealthAdminClient items={filtered} />
    </div>
  );
}
