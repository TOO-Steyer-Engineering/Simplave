import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPermission } from "@/lib/permissions/requirePermission";
import type {
  ProjectMemberBrowseRow,
  ProjectMemberEmployeeOption,
  ProjectMemberProjectOption,
  ProjectMemberVendorOption,
} from "./project-members-types";

type ProjectMemberDbRow = {
  id: string;
  project_id: string;
  employee_id: string;
  member_role: string;
  created_at: string;
  updated_at: string;
};

type ProjectDbRow = {
  id: string;
  code: string | null;
  name: string;
  is_active: boolean;
};

type EmployeeDbRow = {
  id: string;
  first_name: string;
  last_name: string;
  employee_number: string | null;
  is_active: boolean;
};

type MetaDbRow = {
  project_id: string;
  employee_id: string;
  comment: string | null;
  vendor_id: string | null;
};

type VendorDbRow = {
  id: string;
  name: string;
};

export type ProjectMembersBrowseContext = {
  rows: ProjectMemberBrowseRow[];
  projects: ProjectMemberProjectOption[];
  employees: ProjectMemberEmployeeOption[];
  vendors: ProjectMemberVendorOption[];
  canManage: boolean;
};

export async function loadProjectMembersBrowseData(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<ProjectMembersBrowseContext> {
  const canManage = await hasPermission(supabase, "projects.manage");

  const [membersRes, projectsRes, employeesRes, metaRes, vendorsRes] = await Promise.all([
    supabase
      .from("project_members")
      .select("id, project_id, employee_id, member_role, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("projects")
      .select("id, code, name, is_active")
      .eq("tenant_id", tenantId)
      .order("name"),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name, employee_number, is_active")
      .eq("tenant_id", tenantId)
      .order("last_name")
      .order("first_name"),
    supabase
      .from("project_member_meta")
      .select("project_id, employee_id, comment, vendor_id")
      .eq("tenant_id", tenantId),
    supabase.schema("finance").from("vendors").select("id, name").order("name"),
  ]);

  if (membersRes.error) throw new Error(membersRes.error.message);
  if (projectsRes.error) throw new Error(projectsRes.error.message);
  if (employeesRes.error) throw new Error(employeesRes.error.message);
  if (metaRes.error) throw new Error(metaRes.error.message);
  if (vendorsRes.error) throw new Error(vendorsRes.error.message);

  const members = (membersRes.data ?? []) as ProjectMemberDbRow[];
  const projects = (projectsRes.data ?? []) as ProjectDbRow[];
  const employees = (employeesRes.data ?? []) as EmployeeDbRow[];
  const metaRows = (metaRes.data ?? []) as MetaDbRow[];
  const vendorRows = (vendorsRes.data ?? []) as VendorDbRow[];

  const projectById = new Map(projects.map((p) => [p.id, p]));
  const employeeById = new Map(employees.map((e) => [e.id, e]));
  const vendorById = new Map(vendorRows.map((v) => [v.id, v]));
  const metaByKey = new Map(
    metaRows.map((m) => [`${m.project_id}:${m.employee_id}`, m]),
  );

  const rows: ProjectMemberBrowseRow[] = [];
  for (const member of members) {
    const project = projectById.get(member.project_id);
    const employee = employeeById.get(member.employee_id);
    if (!project || !employee) continue;

    const meta = metaByKey.get(`${member.project_id}:${member.employee_id}`);
    const vendorId = meta?.vendor_id ?? null;
    const vendor = vendorId ? vendorById.get(vendorId) : undefined;

    rows.push({
      id: member.id,
      projectId: member.project_id,
      projectCode: project.code,
      projectName: project.name,
      projectIsActive: project.is_active,
      employeeId: member.employee_id,
      employeeFirstName: employee.first_name,
      employeeLastName: employee.last_name,
      employeeNumber: employee.employee_number,
      employeeIsActive: employee.is_active,
      memberRole: member.member_role,
      vendorId,
      vendorName: vendor?.name ?? null,
      comment: meta?.comment ?? null,
      createdAt: member.created_at,
      updatedAt: member.updated_at,
    });
  }

  return {
    rows,
    projects: projects.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      isActive: p.is_active,
    })),
    employees: employees.map((e) => ({
      id: e.id,
      firstName: e.first_name,
      lastName: e.last_name,
      employeeNumber: e.employee_number,
      isActive: e.is_active,
    })),
    vendors: vendorRows.map((v) => ({ id: v.id, name: v.name })),
    canManage,
  };
}
