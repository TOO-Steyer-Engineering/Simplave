import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { csvEscape } from "@/lib/hr/employeeRegistry";
const BOM = "\uFEFF";
const DELIMITER = ";";
const CRLF = "\r\n";
function toCsvRow(cols: string[]): string {
 return cols.map((c) => csvEscape(String(c ?? ""), DELIMITER)).join(DELIMITER);
}
export async function GET(req: Request) {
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
 const url = new URL(req.url);
 const q = (url.searchParams.get("q") ?? "").trim().slice(0, 200);
 const status = url.searchParams.get("status") ?? "";
 const filter = url.searchParams.get("filter") ?? "active";
 const dateFrom = url.searchParams.get("date_from") ?? "";
 const dateTo = url.searchParams.get("date_to") ?? "";
 let query = supabase
 .from("projects")
 .select("id, code, name, status, customer_name, start_date, end_date, created_at")
 .eq("tenant_id", tenantId)
 .order("name");
 if (filter === "active") query = query.eq("is_active", true);
 else if (filter === "archived") query = query.eq("is_active", false);
 if (status) {
 const statuses = status.split(",").map((s) => s.trim()).filter(Boolean);
 if (statuses.length > 0) query = query.in("status", statuses);
 }
 if (dateFrom) query = query.gte("start_date", dateFrom);
 if (dateTo) query = query.lte("end_date", dateTo);
 if (q) query = query.or(`name.ilike.%${q}%,code.ilike.%${q}%`);
 const { data: projects, error } = await query;
 if (error) return new Response(error.message, { status: 500 });
 const projectIds = (projects ?? []).map((p) => p.id);
 const ownerMap = new Map<string, string>();
 if (projectIds.length > 0) {
 const { data: leads } = await supabase
 .from("project_members")
 .select("project_id, employee_id")
 .eq("tenant_id", tenantId)
 .in("project_id", projectIds)
 .eq("member_role", "project_lead");
 const empIds = [...new Set((leads ?? []).map((l) => l.employee_id))];
 if (empIds.length > 0) {
 const { data: employees } = await supabase
 .from("hr_core_employees")
 .select("id, first_name, last_name")
 .eq("tenant_id", tenantId)
 .in("id", empIds);
 const empNames = new Map<string, string>();
 for (const e of employees ?? []) {
 empNames.set(e.id, [e.first_name, e.last_name].filter(Boolean).join(" ").trim() || "");
 }
 for (const l of leads ?? []) {
 ownerMap.set(l.project_id, empNames.get(l.employee_id) ?? "");
 }
 }
 }
 const rows: string[] = [];
 rows.push(toCsvRow(["project_code", "project_name", "status", "stage", "customer_name", "owner_name", "start_date", "end_date", "created_at"]));
 for (const p of projects ?? []) {
 rows.push(toCsvRow([
 p.code ?? "",
 p.name ?? "",
 p.status ?? "",
 p.status ?? "",
 p.customer_name ?? "",
 ownerMap.get(p.id) ?? "",
 p.start_date ? new Date(p.start_date).toISOString().slice(0, 10) : "",
 p.end_date ? new Date(p.end_date).toISOString().slice(0, 10) : "",
 p.created_at ? new Date(p.created_at).toISOString().slice(0, 10) : "",
 ]));
 }
 const csv = BOM + rows.join(CRLF) + CRLF;
 const filename = `projects_export_${new Date().toISOString().slice(0, 10)}.csv`;
 return new Response(csv, {
 status: 200,
 headers: {
 "Content-Type": "text/csv; charset=utf-8",
 "Content-Disposition": `attachment; filename="${filename}"`,
 },
 });
}
