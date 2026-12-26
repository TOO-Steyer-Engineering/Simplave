import { createOptionalClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ThirdPartyNoticesTable } from "@/components/legal/ThirdPartyNoticesTable";

export const metadata = {
  title: "Lizenzen",
  description: "Third-Party- und Open-Source-Lizenzen",
};

export default async function LicensesPage() {
  const { locale, t } = await getServerTranslator();
  const supabase = await createOptionalClient();

  const notices = supabase
    ? (
        await supabase
          .schema("legal")
          .from("third_party_notices")
          .select(
            "package_name, package_version, license_name, copyright_notice, source_url, notice_text, source_type",
          )
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
      ).data
    : [];

  return (
    <I18nProvider locale={locale}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">{t("legal.licenses.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("legal.footerDialog.fallback.licenses")}</p>
        </div>
        <ThirdPartyNoticesTable
          notices={notices ?? []}
          emptyLabel={t("legal.licenses.fallbackBody")}
        />
      </div>
    </I18nProvider>
  );
}
