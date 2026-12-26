import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { ThirdPartyNoticesTable } from "@/components/legal/ThirdPartyNoticesTable";

export const metadata = {
  title: "Lizenzen",
  description: "Third-Party- und Open-Source-Lizenzen",
};

export default async function SettingsLegalLicensesPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  const { data: notices } = await supabase
    .schema("legal")
    .from("third_party_notices")
    .select(
      "package_name, package_version, license_name, copyright_notice, source_url, notice_text, source_type",
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-2xl font-bold">{t("legal.licenses.title")}</p>
        <p className="mt-2 text-muted-foreground">{t("legal.footerDialog.fallback.licenses")}</p>
      </div>
      <ThirdPartyNoticesTable
        notices={notices ?? []}
        emptyLabel={t("legal.licenses.fallbackBody")}
      />
    </div>
  );
}
