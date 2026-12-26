"use client";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import Link from "next/link";
import { useT } from "@/i18n/useT";
export default function AbhaengigkeitenPage() {
 const t = useT();
 return (
 <div className="space-y-4">
 <div>
 <ShellPageTitle title={t("projectPortfolio.dependencies")} />
 </div>
  
 <div className="ui-section">
 <p className="text-sm text-[var(--shell-text-muted)]">{t("common.comingSoon")}</p>
 </div>
 </div>
 );
}
