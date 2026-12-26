import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

export default async function SupportChangelogPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { t } = await getServerTranslator();

  return (
    <div className="space-y-4">
            <ShellPageTitle title={t("nav.changelog")} />
      <div className="ui-section">
        <p className="text-sm text-[var(--shell-text-muted)]">{t("common.comingSoon")}</p>
      </div>
    </div>
  );
}
