import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { LegalSourcesAdminClient } from "./LegalSourcesAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.sources.title",
    "legal.settings.adminUi.pages.sources.description",
  );
}

export default async function LegalSourcesAdminPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  const { data: jurisdictions } = await supabase
    .schema("legal")
    .from("legal_jurisdictions")
    .select("code, default_locale, display_name")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const { data: sources } = await supabase
    .schema("legal")
    .from("legal_source_traceability_v")
    .select("*")
    .order("jurisdiction_code")
    .order("source_type")
    .order("source_title");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.admin.sources")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.sourceTraceability")}: {t("legal.settings.sourceType")},{" "}
        {t("legal.settings.primarySource")}, {t("legal.settings.checkedAt")},{" "}
        {t("legal.settings.sectionCompleteness")} / Glossar-Verknüpfungen.
      </p>
      <LegalSourcesAdminClient
        jurisdictions={jurisdictions ?? []}
        sources={sources ?? []}
      />
    </div>
  );
}
