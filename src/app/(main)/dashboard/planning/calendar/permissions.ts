import type { SupabaseClient } from "@supabase/supabase-js";
export type RoleName =
 | "admin"
 | "office"
 | "hr"
 | "employee"
 | "project_lead"
 | "site_manager";
export type UserContext = {
 userId: string;
 roles: RoleName[];
 employeeId: string | null;
};
async function requireUserId(supabase: SupabaseClient): Promise<string> {
 const { data, error } = await supabase.auth.getUser();
 if (error || !data?.user?.id) throw new Error("UNAUTHENTICATED");
 return data.user.id;
}
async function listMyRoles(supabase: SupabaseClient, userId: string): Promise<RoleName[]> {
 const { data: ur, error: urErr } = await supabase
 .from("user_roles")
 .select("role_id")
 .eq("user_id", userId);
 if (urErr) return [];
 const roleIds = (ur ?? []).map((r) => r?.role_id).filter(Boolean);
 if (roleIds.length === 0) return [];
 const { data: roles, error: rErr } = await supabase
 .from("roles")
 .select("name")
 .in("id", roleIds);
 if (rErr) return [];
 return (roles ?? [])
 .map((r) => r?.name as RoleName | undefined)
 .filter(Boolean) as RoleName[];
}
async function getMyEmployeeId(
 supabase: SupabaseClient,
 userId: string
): Promise<string | null> {
 // employees.user_id exists (FK to auth.users)
 const { data, error } = await supabase
 .from("hr_core_employees")
 .select("id")
 .eq("user_id", userId)
 .limit(1)
 .maybeSingle();
 if (error) return null;
 return data?.id ?? null;
}
export async function getUserContext(supabase: SupabaseClient): Promise<UserContext> {
 const userId = await requireUserId(supabase);
 const roles = await listMyRoles(supabase, userId);
 const employeeId = await getMyEmployeeId(supabase, userId);
 return { userId, roles, employeeId };
}
export function isAlwaysEditor(ctx: UserContext): boolean {
 // DB Policies: admin/office are always allowed to write
 return ctx.roles.includes("admin") || ctx.roles.includes("office");
}
export function isProjectScopedEditor(ctx: UserContext): boolean {
 return ctx.roles.includes("project_lead") || ctx.roles.includes("site_manager");
}
export async function isCurrentUserProjectMember(
 supabase: SupabaseClient,
 ctx: UserContext,
 projectId: string
): Promise<boolean> {
 if (!ctx.employeeId) return false;
 const { data, error } = await supabase
 .from("project_members")
 .select("id")
 .eq("project_id", projectId)
 .eq("employee_id", ctx.employeeId)
 .limit(1);
 if (error) return false;
 return (data ?? []).length > 0;
}
export async function isEmployeeProjectMember(
 supabase: SupabaseClient,
 projectId: string,
 employeeId: string
): Promise<boolean> {
 const { data, error } = await supabase
 .from("project_members")
 .select("id")
 .eq("project_id", projectId)
 .eq("employee_id", employeeId)
 .limit(1);
 if (error) return false;
 return (data ?? []).length > 0;
}
