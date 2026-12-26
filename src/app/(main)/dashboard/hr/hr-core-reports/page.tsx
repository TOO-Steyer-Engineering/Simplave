import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import {
  employeeDepartmentLocationNameEmbeds,
  nestedEmployeeDepartmentNameEmbed,
} from "@/lib/hr/employee-select-embeds";
import {
  HrCoreReportsClient,
  type HrCoreReportsData,
} from "./HrCoreReportsClient";

type RoleJoinRow = { roles: { name: string }[] | null };

type QualMatrixRow = {
  employee_id: string;
  employees: {
    first_name: string;
    last_name: string;
    departments: { name: string } | null;
  } | null;
  qualification_catalog: { id: string; name: string } | null;
  status: string;
  expires_at: string | null;
};

export default async function ReportsPage() {
  const { t } = await getServerTranslator();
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
  const canAccess =
    roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
  if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) {
    redirect("/dashboard");
  }

  const today = new Date().toISOString().slice(0, 10);

  const [employeesRes, qualMatrixRes, qualCatalogRes] = await Promise.all([
    supabase
      .from("hr_core_employees")
      .select(`id, department_id, location_id, is_active, ${employeeDepartmentLocationNameEmbeds}`)
      .eq("is_active", true),
    supabase
      .from("hr_plus_employee_qualifications")
      .select(
        `employee_id, ${nestedEmployeeDepartmentNameEmbed}, qualification_catalog(id, name), status, expires_at`,
      )
      .order("employee_id"),
    supabase
      .from("hr_plus_qualification_catalog")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  const employees = employeesRes.data ?? [];
  const qualMatrix = (qualMatrixRes.data ?? []) as unknown as QualMatrixRow[];
  const qualCatalog = qualCatalogRes.data ?? [];

  const deptCounts = new Map<string, { name: string; count: number }>();
  for (const e of employees) {
    const key = e.department_id || "unassigned";
    const name =
      (e as unknown as { departments: { name: string } | null }).departments?.name ||
      t("dashboard.personnel.hrCore.reports.unassigned");
    const existing = deptCounts.get(key) || { name, count: 0 };
    existing.count += 1;
    deptCounts.set(key, existing);
  }
  const headcountByDept = Array.from(deptCounts.entries())
    .map(([id, row]) => ({ id, ...row }))
    .sort((a, b) => b.count - a.count);

  const locCounts = new Map<string, { name: string; count: number }>();
  for (const e of employees) {
    const key = e.location_id || "unassigned";
    const name =
      (e as unknown as { locations: { name: string } | null }).locations?.name ||
      t("dashboard.personnel.hrCore.reports.unassigned");
    const existing = locCounts.get(key) || { name, count: 0 };
    existing.count += 1;
    locCounts.set(key, existing);
  }
  const headcountByLoc = Array.from(locCounts.entries())
    .map(([id, row]) => ({ id, ...row }))
    .sort((a, b) => b.count - a.count);

  const employeeQuals = new Map<
    string,
    { name: string; dept: string; quals: Map<string, { status: string; expires: string | null }> }
  >();
  for (const row of qualMatrix) {
    const empId = row.employee_id;
    const empName = row.employees
      ? `${row.employees.first_name} ${row.employees.last_name}`
      : t("dashboard.personnel.hrCore.reports.unknown");
    const empDept = row.employees?.departments?.name || "";
    const qualId = row.qualification_catalog?.id || "";
    if (!employeeQuals.has(empId)) {
      employeeQuals.set(empId, { name: empName, dept: empDept, quals: new Map() });
    }
    if (qualId) {
      employeeQuals.get(empId)!.quals.set(qualId, { status: row.status, expires: row.expires_at });
    }
  }

  const matrixData = Array.from(employeeQuals.entries())
    .map(([id, row]) => ({
      id,
      name: row.name,
      dept: row.dept,
      quals: Object.fromEntries(row.quals.entries()),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  let validCount = 0;
  let expiringCount = 0;
  let expiredCount = 0;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  for (const row of qualMatrix) {
    const expires = row.expires_at;
    if (expires && expires < today) {
      expiredCount += 1;
      continue;
    }
    if (expires && new Date(expires).getTime() - Date.now() < thirtyDaysMs) {
      expiringCount += 1;
      continue;
    }
    validCount += 1;
  }

  const expectedSlots = employees.length * qualCatalog.length;
  const assignmentCount = qualMatrix.filter((row) => row.qualification_catalog?.id).length;
  const missingSlots = Math.max(0, expectedSlots - assignmentCount);

  const data: HrCoreReportsData = {
    employeeTotal: employees.length,
    departmentCount: deptCounts.size,
    locationCount: locCounts.size,
    qualCatalogCount: qualCatalog.length,
    assignmentCount,
    validCount,
    expiringCount,
    expiredCount,
    missingSlots,
    headcountByDept,
    headcountByLoc,
    qualCatalog,
    matrixData,
    today,
  };

  return <HrCoreReportsClient data={data} />;
}
