import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { HrAuditListClient } from "./HrAuditListClient";
import type { HrAuditBrowseRow } from "@/components/hr/HrAuditBrowseTable";

type RoleJoinRow = { roles: { name: string }[] | null };
type EmployeeBasic = {
  id: string;
  first_name: string;
  last_name: string;
};

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");

  await getServerTranslator();

  const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
  const roleNames = roleRes.error
    ? []
    : ((roleRes.data ?? []) as unknown as RoleJoinRow[])
        .flatMap((r) => r.roles ?? [])
        .map((r) => r.name);
  const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
  if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");

  const filterEmployee = typeof params.employee === "string" ? params.employee : "";
  const filterEntityType = typeof params.entity_type === "string" ? params.entity_type : "";
  const filterField = typeof params.field === "string" ? params.field : "";
  const filterFrom = typeof params.from === "string" ? params.from : "";
  const filterTo = typeof params.to === "string" ? params.to : "";
  const page = Math.max(1, parseInt(typeof params.page === "string" ? params.page : "1", 10));
  const limit = 50;
  const offset = (page - 1) * limit;

  let query = supabase
    .from("hr_core_employee_change_log")
    .select("id, entity_type, entity_id, field_name, old_value, new_value, changed_by, changed_at", {
      count: "exact",
    })
    .order("changed_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (filterEmployee) query = query.eq("entity_id", filterEmployee);
  if (filterEntityType) query = query.eq("entity_type", filterEntityType);
  if (filterField) query = query.ilike("field_name", `%${filterField}%`);
  if (filterFrom) query = query.gte("changed_at", `${filterFrom}T00:00:00`);
  if (filterTo) query = query.lte("changed_at", `${filterTo}T23:59:59`);

  const { data: logs, count: totalCount } = await query;
  const auditLogs = (logs ?? []) as HrAuditBrowseRow[];

  const { data: employees } = await supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name")
    .order("last_name");
  const employeeList = (employees ?? []) as EmployeeBasic[];
  const employeeMap = Object.fromEntries(
    employeeList.map((e) => [e.id, `${e.first_name} ${e.last_name}`]),
  );

  const userIds = [...new Set(auditLogs.filter((l) => l.changed_by).map((l) => l.changed_by!))];
  const userMap: Record<string, string> = {};
  if (userIds.length > 0) {
    const { data: userEmployees } = await supabase
      .from("hr_core_employees")
      .select("user_id, first_name, last_name")
      .in("user_id", userIds);
    (userEmployees ?? []).forEach((e) => {
      if (e.user_id) {
        userMap[e.user_id] = `${e.first_name} ${e.last_name}`;
      }
    });
  }

  const totalPages = Math.ceil((totalCount ?? 0) / limit);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <HrAuditListClient
        logs={auditLogs}
        totalCount={totalCount ?? 0}
        page={page}
        totalPages={totalPages}
        employees={employeeList}
        employeeMap={employeeMap}
        userMap={userMap}
        filters={{
          employee: filterEmployee,
          entity_type: filterEntityType,
          field: filterField,
          from: filterFrom,
          to: filterTo,
        }}
      />
    </div>
  );
}
