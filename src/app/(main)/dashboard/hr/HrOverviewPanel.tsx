import { redirect } from "next/navigation";
import { getServerTranslator } from "@/i18n/server";
import { hasHrPlus } from "@/lib/hr-plus";
import { requireHrRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { HrOverviewClient, type HrOverviewData } from "./HrOverviewClient";
import { hrAuditEntryHref, hrAuditFieldLabel } from "@/lib/hr/audit-field-label";
import { employeeDepartmentNameEmbed } from "@/lib/hr/employee-select-embeds";

type EmployeeRow = {
  id: string;
  employee_number: string | null;
  first_name: string | null;
  last_name: string | null;
  is_active: boolean;
  created_at: string | null;
  department_id: string | null;
  departments: { name: string | null } | { name: string | null }[] | null;
};

type PayPeriodRow = {
  id: string;
  year: number;
  month: number;
  status: string;
};

type AuditRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  field_name: string | null;
  changed_at: string;
};

function relDepartmentName(rel: EmployeeRow["departments"]): string | null {
  if (!rel) return null;
  if (Array.isArray(rel)) return rel[0]?.name ?? null;
  return rel.name ?? null;
}

function auditScopeLabel(entityType: string, t: (key: string) => string): string {
  switch (entityType) {
    case "employee":
      return t("dashboard.personnel.hrCore.audit.scopes.masterData");
    case "employment":
      return t("dashboard.personnel.hrCore.audit.scopes.employment");
    case "document":
      return t("dashboard.personnel.hrCore.audit.scopes.documents");
    default:
      return entityType;
  }
}

export async function HrOverviewPanel() {
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  if (!user) redirect("/auth/login");
  await requireHrRead(supabase, "/dashboard?error=forbidden");

  const { t } = await getServerTranslator(tenantId ?? undefined);
  const hrPlusEnabled = await hasHrPlus();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [
    empRes,
    deptRes,
    locRes,
    payRes,
    qualRes,
    onbRes,
    candRes,
    notifRes,
    auditCountRes,
    recentEmployeesRes,
    openPeriodsRes,
    recentAuditRes,
    headcountRes,
  ] = await Promise.all([
    supabase.from("hr_core_employees").select("id, is_active, department_id"),
    supabase.from("departments").select("id", { count: "exact", head: true }),
    supabase.from("locations").select("id", { count: "exact", head: true }),
    supabase.from("hr_core_pay_periods").select("id", { count: "exact", head: true }).eq("status", "OPEN"),
    hrPlusEnabled
      ? supabase
          .from("hr_plus_employee_qualifications")
          .select("id", { count: "exact", head: true })
          .eq("status", "EXPIRING")
      : Promise.resolve({ count: 0 }),
    hrPlusEnabled
      ? supabase
          .from("hr_plus_onboarding_checklists")
          .select("id", { count: "exact", head: true })
          .eq("status", "active")
      : Promise.resolve({ count: 0 }),
    hrPlusEnabled
      ? supabase
          .from("hr_plus_candidates")
          .select("id", { count: "exact", head: true })
          .eq("status", "ACTIVE")
      : Promise.resolve({ count: 0 }),
    supabase
      .from("hr_core_notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false),
    supabase
      .from("hr_core_employee_change_log")
      .select("id", { count: "exact", head: true })
      .gte("changed_at", sevenDaysAgo),
    supabase
      .from("hr_core_employees")
      .select(
        `id, employee_number, first_name, last_name, is_active, created_at, department_id, ${employeeDepartmentNameEmbed}`,
      )
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("hr_core_pay_periods")
      .select("id, year, month, status")
      .eq("status", "OPEN")
      .order("year", { ascending: false })
      .order("month", { ascending: false })
      .limit(8),
    supabase
      .from("hr_core_employee_change_log")
      .select("id, entity_type, entity_id, field_name, changed_at")
      .order("changed_at", { ascending: false })
      .limit(8),
    supabase
      .from("hr_core_employees")
      .select("department_id, departments(name)")
      .eq("is_active", true),
  ]);

  const employees = empRes.data ?? [];
  const employeeCount = employees.length;
  const activeCount = employees.filter((e) => e.is_active).length;

  const headcountMap = new Map<
    string,
    { departmentId: string | null; department: string; count: number }
  >();
  for (const row of headcountRes.data ?? []) {
    const dept = row.departments as EmployeeRow["departments"];
    const departmentId = (row.department_id as string | null) ?? null;
    const label = relDepartmentName(dept) ?? t("dashboard.metrics.seg.department.unassigned");
    const key = departmentId ?? "__none__";
    const cur = headcountMap.get(key) ?? { departmentId, department: label, count: 0 };
    cur.count += 1;
    headcountMap.set(key, cur);
  }
  const headcountByDepartment = [...headcountMap.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const recentEmployees = ((recentEmployeesRes.data ?? []) as EmployeeRow[]).map((row) => ({
    id: row.id,
    label: `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim() || row.employee_number || row.id.slice(0, 8),
    number: row.employee_number,
    department: relDepartmentName(row.departments),
    isActive: row.is_active,
    createdAt: row.created_at?.slice(0, 10) ?? null,
  }));

  const openPayrollPeriods = ((openPeriodsRes.data ?? []) as PayPeriodRow[]).map((row) => {
    const monthLabel = t(`dashboard.personnel.hrCore.payroll.monthNames.${row.month}`);
    return {
      id: row.id,
      label: `${monthLabel} ${row.year}`,
      status: row.status,
    };
  });

  const recentAuditEntries = ((recentAuditRes.data ?? []) as AuditRow[]).map((row) => ({
    id: row.id,
    scopeLabel: auditScopeLabel(row.entity_type, t),
    fieldLabel: hrAuditFieldLabel(row.field_name, t),
    changedAt: row.changed_at?.slice(0, 10) ?? null,
    href: hrAuditEntryHref(row.entity_type, row.entity_id),
  }));

  const data: HrOverviewData = {
    activeEmployees: activeCount,
    totalEmployees: employeeCount,
    inactiveEmployees: employeeCount - activeCount,
    departmentCount: deptRes.count ?? 0,
    locationCount: locRes.count ?? 0,
    openPayPeriods: payRes.count ?? 0,
    unreadNotifications: notifRes.count ?? 0,
    recentAuditCount: auditCountRes.count ?? 0,
    hrPlusEnabled,
    expiringQuals: qualRes.count ?? 0,
    activeCandidates: candRes.count ?? 0,
    pendingOnboardings: onbRes.count ?? 0,
    recentEmployees,
    openPayrollPeriods,
    recentAuditEntries,
    headcountByDepartment,
  };

  return <HrOverviewClient data={data} />;
}
