import { redirect } from "next/navigation";
import {
  hrPayrollTabFromLegacyQuery,
} from "@/lib/hr/hr-payroll-nav";
import { Routes } from "@/lib/routes";
import {
  personalHubHref,
  personalLegacySearchToHubHref,
  type PersonalL3Tab,
} from "@/lib/nav/module-hub-tabs";

export default async function PayrollIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  if (typeof params.tab === "string") {
    const legacyTab = hrPayrollTabFromLegacyQuery(params.tab);
    if (legacyTab === "datev") redirect(Routes.settings.modules.hr.datev);
    if (legacyTab) {
      redirect(personalLegacySearchToHubHref(legacyTab as PersonalL3Tab, params));
    }
  }
  redirect(personalHubHref("periods"));
}
