import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
type RoleJoinRow = { roles: { name: string }[] | null };
export async function GET(req: NextRequest) {
 const supabase = await createClient();
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) {
 return new NextResponse("Unauthorized", { status: 401 });
 }
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canAccess) {
 return new NextResponse("Forbidden", { status: 403 });
 }
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, (profile as { tenant_id?: string } | null)?.tenant_id));
 // Parse filters from URL
 const { searchParams } = new URL(req.url);
 const filterEmployee = searchParams.get("employee") || "";
 const filterEntityType = searchParams.get("entity_type") || "";
 const filterField = searchParams.get("field") || "";
 const filterFrom = searchParams.get("from") || "";
 const filterTo = searchParams.get("to") || "";
 // Build query
 let query = supabase
 .from("hr_core_employee_change_log")
 .select("id, entity_type, entity_id, field_name, old_value, new_value, changed_by, changed_at")
 .order("changed_at", { ascending: false })
 .limit(5000);
 if (filterEmployee) {
 query = query.eq("entity_id", filterEmployee);
 }
 if (filterEntityType) {
 query = query.eq("entity_type", filterEntityType);
 }
 if (filterField) {
 query = query.ilike("field_name", `%${filterField}%`);
 }
 if (filterFrom) {
 query = query.gte("changed_at", filterFrom + "T00:00:00");
 }
 if (filterTo) {
 query = query.lte("changed_at", filterTo + "T23:59:59");
 }
 const { data: logs } = await query;
 // Fetch employees for name resolution
 const { data: employees } = await supabase.from("hr_core_employees").select("id, user_id, first_name, last_name");
 const employeeMap = new Map((employees ?? []).map((e) => [e.id, `${e.first_name} ${e.last_name}`]));
 const userMap = new Map(
 (employees ?? []).filter((e) => e.user_id).map((e) => [e.user_id!, `${e.first_name} ${e.last_name}`])
 );
 const today = new Date().toISOString().slice(0, 10);
 // Build CSV
 const headers = [
 t("dashboard.personnel.hrCore.auditExport.headers.timestamp"),
 t("dashboard.personnel.hrCore.auditExport.headers.employee"),
 t("dashboard.personnel.hrCore.auditExport.headers.scope"),
 t("dashboard.personnel.hrCore.auditExport.headers.field"),
 t("dashboard.personnel.hrCore.auditExport.headers.old"),
 t("dashboard.personnel.hrCore.auditExport.headers.new"),
 t("dashboard.personnel.hrCore.auditExport.headers.changedBy"),
 ];
 const rows = (logs ?? []).map((log) => {
 const timestamp = fmt.dateTime(log.changed_at);
 const employeeName = employeeMap.get(log.entity_id) || log.entity_id;
 const entityType = log.entity_type || "employee";
 const changedByName = log.changed_by ? userMap.get(log.changed_by) || "System" : "System";
 return [
 `"${timestamp}"`,
 `"${employeeName}"`,
 `"${entityType}"`,
 `"${log.field_name}"`,
 `"${(log.old_value || "").replace(/"/g, '""')}"`,
 `"${(log.new_value || "").replace(/"/g, '""')}"`,
 `"${changedByName}"`,
 ].join(";");
 });
 const csv = [headers.join(";"), ...rows].join("\n");
 return new NextResponse(csv, {
 headers: {
 "Content-Type": "text/csv; charset=utf-8",
 "Content-Disposition": `attachment; filename="audit-log-${today}.csv"`,
 },
 });
}
