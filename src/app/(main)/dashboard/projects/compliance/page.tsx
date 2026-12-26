"use client";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import Link from "next/link";
import { useT } from "@/i18n/useT";
export default function CompliancePage() {
 const t = useT();
 return (
 <div className="space-y-4">
 <ShellPageTitle title={t("projectCompliance.title")} description={t("projectCompliance.subtitle")} />
  
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 <Link href="/dashboard/projects/compliance/a1" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
 <div className="font-medium">
 {t("projectCompliance.a1")}
 </div>
 </Link>
 <Link href="/dashboard/projects/compliance/visa" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
 <div className="font-medium">
 {t("projectCompliance.visa")}
 </div>
 </Link>
 <Link href="/dashboard/projects/compliance/assignments" className="ui-section p-4 hover:bg-[var(--shell-nav-hover-bg)] block">
 <div className="font-medium">
 {t("projectCompliance.assignments")}
 </div>
 </Link>
 </div>
 </div>
 );
}
