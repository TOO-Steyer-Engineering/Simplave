"use client";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import Link from "next/link";
import { useT } from "@/i18n/useT";
export default function PortfolioPage() {
 const t = useT();
 return (
 <div className="space-y-4">
 <ShellPageTitle title={t("projectPortfolio.title")} description={t("projectPortfolio.subtitle")} />
  
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 <Link href="/dashboard/projects/portfolio/uebersicht" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
 <div className="font-medium">
 {t("projectPortfolio.overview")}
 </div>
 </Link>
 <Link href="/dashboard/projects/portfolio/stage-gates" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
 <div className="font-medium">
 {t("projectPortfolio.stageGates")}
 </div>
 </Link>
 <Link href="/dashboard/projects/portfolio/abhaengigkeiten" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
 <div className="font-medium">
 {t("projectPortfolio.dependencies")}
 </div>
 </Link>
 </div>
 </div>
 );
}
