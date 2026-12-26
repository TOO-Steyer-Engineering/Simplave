import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { getTenantLegalRuntimeStatusAction, getLegalReleaseControlDashboardAction } from "@/lib/legal/actions";
import { LegalRuntimeAdminClient } from "./LegalRuntimeAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.runtime.title",
    "legal.settings.adminUi.pages.runtime.description",
  );
}

const JURISDICTION_ORDER = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

export default async function LegalRuntimeAdminPage({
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

  const [runtimeStatus, releaseControl] = await Promise.all([
    getTenantLegalRuntimeStatusAction(tenantFilter ?? currentTenantId),
    getLegalReleaseControlDashboardAction(),
  ]);

  const releasableJurisdictions = releaseControl
    .filter((r) => r.releaseStatus === "releasable" || r.releaseStatus === "releasable_with_accepted_risks" || r.releaseStatus === "released")
    .map((r) => r.jurisdictionCode);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.runtime")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.runtimeAssignments")}, {t("legal.settings.activationMode")}, {t("legal.settings.effectiveFrom")}
      </p>
      <LegalRuntimeAdminClient
        items={runtimeStatus}
        tenantId={tenantFilter ?? currentTenantId}
        jurisdictionFilter={jurisdictionFilter}
        releasableJurisdictions={releasableJurisdictions}
        allJurisdictions={JURISDICTION_ORDER}
      />
    </div>
  );
}
