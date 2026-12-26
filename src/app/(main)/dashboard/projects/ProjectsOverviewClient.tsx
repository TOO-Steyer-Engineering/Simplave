"use client";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import Link from "next/link";
import { useT } from "@/i18n/useT";
export function ProjectsOverviewClient() {
 const t = useT();
 return (
 <div className="space-y-6">
      <ShellPageTitle title={t("projects.title")} />
 {/* Quick Access */}
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 <Link
 href="/dashboard/projects/list"
          className="ui-card ui-card-hover p-4 block"
 >
 <div className="font-medium">{t("projects.list.title")}</div>
 <p className="text-sm text-[var(--shell-text-muted)] mt-1">{t("projects.overview")}</p>
 </Link>
 <Link
 href="/dashboard/projects/favorites"
          className="ui-card ui-card-hover p-4 block"
 >
 <div className="font-medium">{t("projects.favorites.title")}</div>
 <p className="text-sm text-[var(--shell-text-muted)] mt-1">{t("projects.subtitle")}</p>
 </Link>
 <Link
 href="/dashboard/projects/recent"
          className="ui-card ui-card-hover p-4 block"
 >
 <div className="font-medium">{t("projects.recent.title")}</div>
 <p className="text-sm text-[var(--shell-text-muted)] mt-1">{t("projects.subtitle")}</p>
 </Link>
 </div>
 {/* Reports & Management */}
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 <Link
 href="/dashboard/projects/reports"
          className="ui-card ui-card-hover p-4 block"
 >
 <div className="font-medium">{t("projectReports.title")}</div>
 <p className="text-sm text-[var(--shell-text-muted)] mt-1">
 {t("projectReports.subtitle")}
 </p>
 </Link>
 <Link
 href="/dashboard/projects/portfolio"
          className="ui-card ui-card-hover p-4 block"
 >
 <div className="font-medium">{t("projectPortfolio.title")}</div>
 <p className="text-sm text-[var(--shell-text-muted)] mt-1">
 {t("projectPortfolio.subtitle")}
 </p>
 </Link>
 <Link
 href="/dashboard/projects/compliance"
          className="ui-card ui-card-hover p-4 block"
 >
 <div className="font-medium">{t("projectCompliance.title")}</div>
 <p className="text-sm text-[var(--shell-text-muted)] mt-1">
 {t("projectCompliance.subtitle")}
 </p>
 </Link>
 </div>
 </div>
 );
}
