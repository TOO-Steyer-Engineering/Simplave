import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";

export const dynamic = "force-dynamic";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: tm } = user
    ? await supabase.from("profiles").select("tenant_id").eq("id", user.id).single()
    : { data: null };
  const tenantId = tm?.tenant_id ?? undefined;

  const { t, locale } = await getServerTranslator(tenantId);

  return (
    <div className="p-4 max-w-full">
        <div className="mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/settings/overview" className={buttonClasses({ variant: "outline", size: "sm" })}>
              {t("settings.general")}
            </Link>
            <Link href="/settings/modules/planning/calendar" className={buttonClasses({ variant: "outline", size: "sm" })}>
              {t("settings.planning")}
            </Link>
            <Link href="/settings/app/locale" className={buttonClasses({ variant: "outline", size: "sm" })}>
              {t("nav.appLocaleAndFormats")} <span className="text-[var(--shell-text-muted)]">({locale})</span>
            </Link>
          </div>
        </div>
        {children}
      </div>
  );
}
