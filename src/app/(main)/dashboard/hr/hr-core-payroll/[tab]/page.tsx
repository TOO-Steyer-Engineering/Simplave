import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { PayrollClient, type Employee, type PayrollExportEmployee } from "../PayrollClient";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { hrPayrollTabFromSegment } from "@/lib/hr/hr-payroll-nav";
import { Routes } from "@/lib/routes";
import {
  personalLegacySearchToHubHref,
  type PersonalL3Tab,
} from "@/lib/nav/module-hub-tabs";

type RoleJoinRow = { roles: { name: string }[] | null };

export default async function PayrollTabPage({
  params,
  searchParams,
  embeddedInHub = false,
}: {
  params: Promise<{ tab: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  embeddedInHub?: boolean;
}) {
  const { tab: tabSegment } = await params;
  const activeTab = hrPayrollTabFromSegment(tabSegment);
  if (!activeTab) notFound();
  if (activeTab === "datev") redirect(Routes.settings.modules.hr.datev);

  const query = await searchParams;
  if (!embeddedInHub) {
    redirect(personalLegacySearchToHubHref(activeTab as PersonalL3Tab, query));
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");

  const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
  const roleNames = roleRes.error
    ? []
    : ((roleRes.data ?? []) as unknown as RoleJoinRow[])
        .flatMap((r) => r.roles ?? [])
        .map((r) => r.name);
  const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
  if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");

  const [
    periodsRes,
    employeesRes,
    legalEntitiesRes,
    codesRes,
    datevTargetsRes,
    exportRunsRes,
    allowancesRes,
    exportDataRes,
  ] = await Promise.all([
    supabase
      .from("hr_core_pay_periods")
      .select("*")
      .order("year", { ascending: false })
      .order("month", { ascending: false })
      .limit(24),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name, employee_number, is_active")
      .eq("is_active", true)
      .order("last_name"),
    supabase.from("hr_core_legal_entities").select("id, name, country").eq("is_active", true).order("name"),
    supabase.from("hr_core_payroll_input_codes").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("hr_core_datev_targets").select("*").eq("is_active", true).order("name"),
    supabase
      .from("hr_core_export_runs")
      .select("*, hr_core_pay_periods(year, month), hr_core_datev_targets(name, program)")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("hr_core_employee_allowances")
      .select("*, employees:hr_core_employees(first_name, last_name)")
      .is("valid_to", null)
      .order("type"),
    supabase.from("hr_core_v_payroll_export").select("*"),
  ]);

  return (
    <PayrollClient
      activeTab={activeTab}
      urlOk={typeof query.ok === "string" ? query.ok : ""}
      urlError={typeof query.error === "string" ? query.error : ""}
      initialPeriodId={typeof query.period === "string" ? query.period : ""}
      periods={periodsRes.data ?? []}
      employees={(employeesRes.data ?? []) as Employee[]}
      legalEntities={legalEntitiesRes.data ?? []}
      inputCodes={codesRes.data ?? []}
      datevTargets={datevTargetsRes.data ?? []}
      exportRuns={exportRunsRes.data ?? []}
      allowances={allowancesRes.data ?? []}
      exportData={(exportDataRes.data ?? []) as PayrollExportEmployee[]}
    />
  );
}
