import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { nestedEmployeeDepartmentNameEmbed } from "@/lib/hr/employee-select-embeds";
type RoleJoinRow = { roles: { name: string }[] | null };
type QualMatrixRow = {
 employee_id: string;
 employees: { first_name: string; last_name: string; departments: { name: string } | null } | null;
 qualification_catalog: { id: string; name: string } | null;
 status: string;
 expires_at: string | null;
};
export async function GET() {
 const supabase = await createClient();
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
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
 if (!canAccess) {
 return new NextResponse("Forbidden", { status: 403 });
 }
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const today = new Date().toISOString().slice(0, 10);
 // Fetch data
 const [qualMatrixRes, qualCatalogRes] = await Promise.all([
 supabase
 .from("hr_plus_employee_qualifications")
 .select(`employee_id, ${nestedEmployeeDepartmentNameEmbed}, qualification_catalog(id, name), status, expires_at`)
 .order("employee_id"),
 supabase
 .from("hr_plus_qualification_catalog")
 .select("id, name")
 .eq("is_active", true)
 .order("name"),
 ]);
 const qualMatrix = (qualMatrixRes.data ?? []) as unknown as QualMatrixRow[];
 const qualCatalog = qualCatalogRes.data ?? [];
 // Build matrix
 const employeeQuals = new Map<string, { name: string; dept: string; quals: Map<string, { status: string; expires: string | null }> }>();
 qualMatrix.forEach((row) => {
 const empId = row.employee_id;
 const empName = row.employees ? `${row.employees.first_name} ${row.employees.last_name}` : t("dashboard.personnel.hrCore.qualMatrixExport.unknown");
 const empDept = row.employees?.departments?.name || "";
 const qualId = row.qualification_catalog?.id || "";
 if (!employeeQuals.has(empId)) {
 employeeQuals.set(empId, { name: empName, dept: empDept, quals: new Map() });
 }
 if (qualId) {
 employeeQuals.get(empId)!.quals.set(qualId, { status: row.status, expires: row.expires_at });
 }
 });
 const matrixData = Array.from(employeeQuals.entries())
 .map(([id, data]) => ({ id, ...data }))
 .sort((a, b) => a.name.localeCompare(b.name));
 // Build CSV
 const headers = [t("dashboard.personnel.hrCore.qualMatrixExport.headers.employee"), t("dashboard.personnel.hrCore.qualMatrixExport.headers.department"), ...qualCatalog.map((q) => q.name)];
 const rows = matrixData.map((row) => {
 const cols = [
 `"${row.name}"`,
 `"${row.dept}"`,
 ...qualCatalog.map((q) => {
 const qual = row.quals.get(q.id);
 if (!qual) return "";
 const isExpired = qual.expires && qual.expires < today;
 const isExpiring = qual.expires && !isExpired &&
 new Date(qual.expires).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000;
 if (isExpired) return t("dashboard.personnel.hrCore.qualMatrixExport.expired");
 if (isExpiring) return t("dashboard.personnel.hrCore.qualMatrixExport.expiring", { date: qual.expires! });
 return t("dashboard.personnel.hrCore.qualMatrixExport.valid");
 }),
 ];
 return cols.join(";");
 });
 const csv = [headers.join(";"), ...rows].join("\n");
 return new NextResponse(csv, {
 headers: {
 "Content-Type": "text/csv; charset=utf-8",
 "Content-Disposition": `attachment; filename="qualifikations-matrix-${today}.csv"`,
 },
 });
}
