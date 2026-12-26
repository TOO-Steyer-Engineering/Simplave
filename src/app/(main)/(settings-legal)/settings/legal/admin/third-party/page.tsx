import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.thirdParty.title",
    "legal.settings.adminUi.pages.thirdParty.description",
  );
}

export default async function LegalAdminThirdPartyPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  const { data: notices } = await supabase
    .schema("legal")
    .from("third_party_notices")
    .select("*")
    .order("sort_order", { ascending: true });

  return (
    <div className="space-y-6">
      <p className="text-2xl font-bold">{t("legal.settings.adminUi.pages.thirdParty.title")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.adminUi.thirdPartyIntro")}
      </p>
      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full divide-y divide-[var(--shell-border-subtle)]">
          <thead className="bg-[var(--color-neutral-100)]">
            <tr>
              <th className="px-4 py-2 text-left text-sm font-medium">
                {t("legal.settings.adminUi.thirdPartyTablePackage")}
              </th>
              <th className="px-4 py-2 text-left text-sm font-medium">
                {t("legal.settings.adminUi.thirdPartyTableVersion")}
              </th>
              <th className="px-4 py-2 text-left text-sm font-medium">
                {t("legal.settings.adminUi.thirdPartyTableLicense")}
              </th>
              <th className="px-4 py-2 text-left text-sm font-medium">{t("common.status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--shell-border-subtle)]">
            {notices?.map((n) => (
              <tr key={n.id} className="bg-[var(--shell-card-bg)]">
                <td className="px-4 py-2">{n.package_name}</td>
                <td className="px-4 py-2">{n.package_version ?? "—"}</td>
                <td className="px-4 py-2">{n.license_name}</td>
                <td className="px-4 py-2">{n.is_active ? t("common.active") : t("common.inactive")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(!notices || notices.length === 0) && (
        <p className="text-[var(--shell-text-secondary)]">{t("legal.settings.adminUi.noThirdPartyNotices")}</p>
      )}
    </div>
  );
}
