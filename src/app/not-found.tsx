import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";

export default async function NotFound() {
  const { t } = await getServerTranslator();
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-[var(--shell-canvas-bg,#f8fafc)] p-6 text-[var(--shell-text-primary,#0f172a)]">
      <h1 className="text-xl font-semibold">{t("common.pageNotFound")}</h1>
      <p className="max-w-md text-center text-sm text-[var(--shell-text-secondary,#475569)]">
        {t("common.pageNotFoundBody")}
      </p>
      <Link
        href={Routes.dashboard}
        className="text-sm font-medium text-[var(--theme-brand-primary,#2563eb)] underline"
      >
        {t("common.back")}
      </Link>
    </div>
  );
}
