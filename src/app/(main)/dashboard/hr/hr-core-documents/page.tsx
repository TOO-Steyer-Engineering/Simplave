import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

/** Keine eigene Ablage — Testhand soll den Hinweis sehen, nicht still umgeleitet werden. */
export default async function HRDocumentsPage() {
  const { t } = await getServerTranslator();
  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("hrDocuments.title")} description={t("hrDocuments.subtitle")} />
      <p className="text-sm text-[var(--shell-text-secondary)]">{t("hrDocuments.noItems")}</p>
      <Link href={Routes.hr.employees} className="ui-link text-sm">
        {t("nav.employees")}
      </Link>
    </div>
  );
}
