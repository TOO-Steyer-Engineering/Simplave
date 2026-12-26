import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { LegalTemplatesAdminClient } from "./LegalTemplatesAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.templates.title",
    "legal.settings.adminUi.pages.templates.description",
  );
}

export default async function LegalTemplatesAdminPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  const { data: jurisdictions } = await supabase
    .schema("legal")
    .from("legal_jurisdictions")
    .select("code, default_locale, available_locales")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const { data: templates } = await supabase
    .schema("legal")
    .from("legal_template_packs")
    .select("id, jurisdiction_code, document_kind, locale, template_name, is_default, is_placeholder, source_type")
    .order("jurisdiction_code")
    .order("document_kind")
    .order("locale");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.templates")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        Template-Packs pro Jurisdiktion und Dokumenttyp. Nur erlaubte Locale/Jurisdiction-Kombinationen.
      </p>
      <LegalTemplatesAdminClient
        jurisdictions={jurisdictions ?? []}
        templates={templates ?? []}
      />
    </div>
  );
}
