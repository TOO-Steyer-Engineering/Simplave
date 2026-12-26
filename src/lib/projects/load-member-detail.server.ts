import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectMemberBrowseRow } from "@/app/(main)/dashboard/projects/members/_lib/project-members-types";

/**
 * Loads a single project_members row (membership identity = member.id).
 */
export async function loadMemberDetailPayload(
  supabase: SupabaseClient,
  tenantId: string,
  memberId: string,
): Promise<ProjectMemberBrowseRow | null> {
  if (!memberId) return null;

  const { data: member, error } = await supabase
    .from("project_members")
    .select("id, project_id, employee_id, member_role, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .eq("id", memberId)
    .maybeSingle();

  if (error || !member) return null;

  const projectId = member.project_id as string;
  const employeeId = member.employee_id as string;

  const [projectRes, employeeRes, metaRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, name, is_active")
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .maybeSingle(),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name, employee_number, is_active")
      .eq("tenant_id", tenantId)
      .eq("id", employeeId)
      .maybeSingle(),
    supabase
      .from("project_member_meta")
      .select("comment, vendor_id")
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .eq("employee_id", employeeId)
      .maybeSingle(),
  ]);

  const project = projectRes.data;
  const employee = employeeRes.data;
  if (!project || !employee) return null;

  const vendorId = (metaRes.data?.vendor_id as string | null) ?? null;
  let vendorName: string | null = null;
  if (vendorId) {
    const { data: vendor } = await supabase
      .schema("finance")
      .from("vendors")
      .select("name")
      .eq("id", vendorId)
      .maybeSingle();
    vendorName = (vendor?.name as string | null) ?? null;
  }

  return {
    id: member.id as string,
    projectId,
    projectCode: (project.code as string | null) ?? null,
    projectName: project.name as string,
    projectIsActive: Boolean(project.is_active),
    employeeId,
    employeeFirstName: employee.first_name as string,
    employeeLastName: employee.last_name as string,
    employeeNumber: (employee.employee_number as string | null) ?? null,
    employeeIsActive: Boolean(employee.is_active),
    memberRole: member.member_role as string,
    vendorId,
    vendorName,
    comment: (metaRes.data?.comment as string | null) ?? null,
    createdAt: member.created_at as string,
    updatedAt: member.updated_at as string,
  };
}
