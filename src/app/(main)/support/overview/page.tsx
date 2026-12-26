import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

export default async function SupportOverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { t } = await getServerTranslator();

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("nav.support")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/support/docs" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
          <h2 className="font-medium">{t("support.docs.title")}</h2>
        </Link>
        <Link href="/support/tickets" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
          <h2 className="font-medium">{t("support.tickets.title")}</h2>
        </Link>
        <Link href="/settings/legal" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
          <h2 className="font-medium">{t("legal.settings.title")}</h2>
        </Link>
      </div>
    </div>
  );
}
