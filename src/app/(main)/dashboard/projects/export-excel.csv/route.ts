import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";
function str(v: unknown): string {
 if (v === null || v === undefined) return "";
 return String(v);
}
export async function GET() {
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return new Response("Unauthorized", { status: 401 });
 const forbidden = await requireAnyPermissionOr403(supabase, ["projects.read", "projects.write", "projects.manage"]);
 if (forbidden) return forbidden;
 const { data: profile } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", user.id)
 .single();
 const tenantId = profile?.tenant_id as string | undefined;
 if (!tenantId) return new Response("Forbidden", { status: 403 });
 const [projectsRes, membersRes, favoritesRes, recentsRes] = await Promise.all([
 supabase
 .from("projects")
 .select("id,code,name,is_active,created_at,updated_at")
 .eq("tenant_id", tenantId)
 .order("name"),
 supabase
 .from("project_members")
 .select("project_id,employee_id,member_role,created_at,updated_at")
 .eq("tenant_id", tenantId),
 supabase
 .from("project_favorites")
 .select("user_id,project_id,created_at")
 .eq("tenant_id", tenantId),
 supabase
 .from("project_recent_views")
 .select("user_id,project_id,last_viewed_at,views_count")
 .eq("tenant_id", tenantId)
 .order("last_viewed_at", { ascending: false }),
 ]);
 if (projectsRes.error) return new Response(projectsRes.error.message, { status: 500 });
 if (membersRes.error) return new Response(membersRes.error.message, { status: 500 });
 if (favoritesRes.error) return new Response(favoritesRes.error.message, { status: 500 });
 if (recentsRes.error) return new Response(recentsRes.error.message, { status: 500 });
 const projects = (projectsRes.data ?? []) as Array<{
 id: string;
 code: string | null;
 name: string;
 is_active: boolean;
 created_at: string;
 updated_at: string;
 }>;
 const members = (membersRes.data ?? []) as Array<{
 project_id: string;
 employee_id: string;
 member_role: string;
 created_at: string;
 updated_at: string;
 }>;
 const favorites = (favoritesRes.data ?? []) as Array<{
 user_id: string;
 project_id: string;
 created_at: string;
 }>;
 const recents = (recentsRes.data ?? []) as Array<{
 user_id: string;
 project_id: string;
 last_viewed_at: string;
 views_count: number;
 }>;
 const rows: string[][] = [];
 rows.push(["# projects"]);
 rows.push(["id", "code", "name", "is_active", "created_at", "updated_at"]);
 for (const p of projects) {
 rows.push([
 str(p.id),
 str(p.code),
 str(p.name),
 str(p.is_active),
 str(p.created_at),
 str(p.updated_at),
 ]);
 }
 rows.push([]);
 rows.push(["# project_members"]);
 rows.push(["project_id", "employee_id", "member_role", "created_at", "updated_at"]);
 for (const m of members) {
 rows.push([
 str(m.project_id),
 str(m.employee_id),
 str(m.member_role),
 str(m.created_at),
 str(m.updated_at),
 ]);
 }
 rows.push([]);
 rows.push(["# project_favorites"]);
 rows.push(["user_id", "project_id", "created_at"]);
 for (const f of favorites) {
 rows.push([str(f.user_id), str(f.project_id), str(f.created_at)]);
 }
 rows.push([]);
 rows.push(["# project_recent_views"]);
 rows.push(["user_id", "project_id", "last_viewed_at", "views_count"]);
 for (const r of recents) {
 rows.push([
 str(r.user_id),
 str(r.project_id),
 str(r.last_viewed_at),
 str(r.views_count),
 ]);
 }
 const csv = toCsv(rows, ";");
 return new Response("\ufeff" + csv + "\n", {
 status: 200,
 headers: {
 "content-type": "text/csv; charset=utf-8",
 "content-disposition": "attachment; filename=\"projects_export_excel.csv\"",
 },
 });
}
