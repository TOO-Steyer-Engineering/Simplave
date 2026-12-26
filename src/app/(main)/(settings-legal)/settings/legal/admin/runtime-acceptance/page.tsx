import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { getTenantLegalAcceptanceBacklogAction } from "@/lib/legal/actions";
import { LegalRuntimeAcceptanceAdminClient } from "./LegalRuntimeAcceptanceAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.runtimeAcceptance.title",
    "legal.settings.adminUi.pages.runtimeAcceptance.description",
  );
}

export default async function LegalRuntimeAcceptanceAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tenant?: string; jurisdiction?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const tenantFilter = params.tenant ?? null;
  const jurisdictionFilter = params.jurisdiction ?? null;

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").limit(1).single();
  const currentTenantId = profile?.tenant_id ?? null;

  const backlog = await getTenantLegalAcceptanceBacklogAction(tenantFilter ?? currentTenantId, jurisdictionFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.runtimeAcceptance")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.enforcementMode")}, {t("legal.settings.usersPendingAcceptance")}, {t("legal.settings.gracePeriodUntil")}
      </p>
      <LegalRuntimeAcceptanceAdminClient items={backlog} />
    </div>
  );
}
