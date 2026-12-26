import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { getTerminologyReviewMatrixAction } from "@/lib/legal/actions";
import { LegalGlossaryAdminClient } from "./LegalGlossaryAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.glossary.title",
    "legal.settings.adminUi.pages.glossary.description",
  );
}

export default async function LegalGlossaryAdminPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  const { data: jurisdictions } = await supabase
    .schema("legal")
    .from("legal_jurisdictions")
    .select("code, default_locale, available_locales, display_name")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const { data: groups } = await supabase
    .schema("legal")
    .from("legal_glossary_groups")
    .select("jurisdiction_code, group_key, sort_order")
    .order("jurisdiction_code")
    .order("sort_order");

  const { data: entries } = await supabase
    .schema("legal")
    .from("legal_glossary_entries")
    .select("id, jurisdiction_code, locale, glossary_key, label, description, group_key, is_required, status, source_note")
    .order("jurisdiction_code")
    .order("locale")
    .order("glossary_key");

  const terminologyByJurisdiction: Record<string, Awaited<ReturnType<typeof getTerminologyReviewMatrixAction>>> = {};
  for (const j of jurisdictions ?? []) {
    terminologyByJurisdiction[j.code] = await getTerminologyReviewMatrixAction(j.code);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.glossary")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        Glossareinträge je Jurisdiktion und Sprache pflegen. Fehlende required Einträge werden hervorgehoben.
      </p>
      <LegalGlossaryAdminClient
        jurisdictions={jurisdictions ?? []}
        groups={groups ?? []}
        entries={entries ?? []}
        terminologyByJurisdiction={terminologyByJurisdiction}
      />
    </div>
  );
}
