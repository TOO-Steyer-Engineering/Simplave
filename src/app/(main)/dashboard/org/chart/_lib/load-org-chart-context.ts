import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { hasAnyNormalizedRole } from "@/lib/server/main-access";
import type {
  OrgChartContext,
  OrgChartDepartment,
  OrgChartPerson,
  OrgChartProjectBadge,
  OrgChartProjectOption,
} from "./org-chart-types";

type DepartmentDbRow = {
  id: string;
  name: string;
  code: string | null;
  parent_department_id: string | null;
  head_employee_id: string | null;
};

type EmployeeDbRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  work_email: string | null;
  phone: string | null;
  job_title: string | null;
  photo_url: string | null;
  department_id: string | null;
};

type ProfileDbRow = {
  employee_id: string;
  mobile_phone: string | null;
};

type ProjectMemberDbRow = {
  project_id: string;
  employee_id: string;
  member_role: string;
};

type ProjectDbRow = {
  id: string;
  code: string | null;
  name: string;
  is_active: boolean;
};

/** Rollen mit Zugriff auf die HR-Mitarbeiterseite (siehe hr-core-employees/page.tsx). */
const HR_PAGE_ROLES = ["admin", "gf", "it_admin", "it/admin", "office", "hr"] as const;

const LEAD_ROLES = new Set(["project_lead", "pl", "tpl"]);

export async function loadOrgChartContext(
  supabase: SupabaseClient,
  tenantId: string,
  roles: string[],
): Promise<OrgChartContext> {
  const [canEdit, departmentsRes, employeesRes, profilesRes, membersRes, projectsRes] =
    await Promise.all([
      hasPermission(supabase, "hr.manage"),
      supabase
        .from("departments")
        .select("id, name, code, parent_department_id, head_employee_id")
        .eq("tenant_id", tenantId)
        .order("name"),
      supabase
        .from("hr_core_employees")
        .select(
          "id, first_name, last_name, email, work_email, phone, job_title, photo_url, department_id",
        )
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("last_name")
        .order("first_name"),
      supabase.from("hr_core_employee_profiles").select("employee_id, mobile_phone"),
      supabase
        .from("project_members")
        .select("project_id, employee_id, member_role")
        .eq("tenant_id", tenantId),
      supabase
        .from("projects")
        .select("id, code, name, is_active")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("name"),
    ]);

  if (departmentsRes.error) throw new Error(departmentsRes.error.message);
  if (employeesRes.error) throw new Error(employeesRes.error.message);
  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (membersRes.error) throw new Error(membersRes.error.message);
  if (projectsRes.error) throw new Error(projectsRes.error.message);

  const departmentRows = (departmentsRes.data ?? []) as DepartmentDbRow[];
  const employeeRows = (employeesRes.data ?? []) as EmployeeDbRow[];
  const profileRows = (profilesRes.data ?? []) as ProfileDbRow[];
  const memberRows = (membersRes.data ?? []) as ProjectMemberDbRow[];
  const projectRows = (projectsRes.data ?? []) as ProjectDbRow[];

  const mobileByEmployeeId = new Map(profileRows.map((p) => [p.employee_id, p.mobile_phone]));
  const projectById = new Map(projectRows.map((p) => [p.id, p]));

  const membershipsByEmployeeId = new Map<string, OrgChartProjectBadge[]>();
  for (const member of memberRows) {
    const project = projectById.get(member.project_id);
    if (!project) continue; // nur aktive Projekte
    const list = membershipsByEmployeeId.get(member.employee_id) ?? [];
    const existing = list.find((b) => b.projectId === project.id);
    const isLead = LEAD_ROLES.has(member.member_role);
    if (existing) {
      existing.isLead = existing.isLead || isLead;
    } else {
      list.push({ projectId: project.id, code: project.code, name: project.name, isLead });
    }
    membershipsByEmployeeId.set(member.employee_id, list);
  }

  const departments: OrgChartDepartment[] = departmentRows.map((d) => ({
    id: d.id,
    name: d.name,
    code: d.code,
    parentDepartmentId: d.parent_department_id,
    headEmployeeId: d.head_employee_id,
  }));

  const people: OrgChartPerson[] = employeeRows.map((e) => ({
    id: e.id,
    firstName: e.first_name,
    lastName: e.last_name,
    jobTitle: e.job_title,
    email: e.work_email ?? e.email,
    phone: e.phone,
    mobilePhone: mobileByEmployeeId.get(e.id) ?? null,
    photoUrl: e.photo_url,
    departmentId: e.department_id,
    projects: membershipsByEmployeeId.get(e.id) ?? [],
  }));

  const projects: OrgChartProjectOption[] = projectRows.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
  }));

  return {
    departments,
    people,
    projects,
    canEdit,
    canOpenHr: hasAnyNormalizedRole(roles, HR_PAGE_ROLES),
  };
}
