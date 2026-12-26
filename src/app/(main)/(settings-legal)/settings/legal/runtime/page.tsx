import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { getUserLegalCenterAction } from "@/lib/legal/actions";
import { UserLegalCenterCards } from "@/components/legal/UserLegalCenterCards";

export const metadata = {
  title: "Legal Runtime Center",
  description: "Aktive Jurisdiction, Versionen und Acceptance-Status",
};

export default async function LegalRuntimePage() {
  const { t, locale } = await getServerTranslator();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id ?? null;

  const items = await getUserLegalCenterAction(tenantId, user.id, locale);
  const jurisdictionCode = items[0]?.jurisdictionCode ?? "DE";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.settings.runtimeCenter")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.activeJurisdiction")}, {t("legal.settings.activeVersion")}, {t("legal.settings.acceptanceStatus")}
      </p>
      <UserLegalCenterCards
        items={items}
        jurisdictionCode={jurisdictionCode}
        locale={locale}
      />
    </div>
  );
}
