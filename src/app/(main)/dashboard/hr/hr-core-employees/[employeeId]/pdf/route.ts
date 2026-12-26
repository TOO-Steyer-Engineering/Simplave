import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { employeeDepartmentLocationNameEmbeds } from "@/lib/hr/employee-select-embeds";
type RoleJoinRow = { roles: { name: string }[] | null };
/**
 * HR+ Feature: Employee Profile PDF Export
 * Generates a printable HTML page for the employee profile.
 * The browser can then use window.print() to save as PDF.
 */
export async function GET(
 request: NextRequest,
 { params }: { params: Promise<{ employeeId: string }> }
) {
 const { employeeId } = await params;
 const supabase = await createClient();
 // Auth check
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) {
 return new NextResponse("Unauthorized", { status: 401 });
 }
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canExport =
 roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
 if (!canExport) {
 return new NextResponse("Forbidden", { status: 403 });
 }
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 // Fetch employee data
 const { data: employee, error: empErr } = await supabase
 .from("hr_core_employees")
 .select(`
 *,
 ${employeeDepartmentLocationNameEmbeds}
 `)
 .eq("id", employeeId)
 .maybeSingle();
 if (empErr || !employee) {
 return new NextResponse("Employee not found", { status: 404 });
 }
 // Fetch employments
 const { data: employments } = await supabase
 .from("hr_core_employments")
 .select("*")
 .eq("employee_id", employeeId)
 .order("valid_from", { ascending: false });
 // Fetch qualifications (if HR+)
 const { data: qualifications } = await supabase
 .from("hr_plus_employee_qualifications")
 .select("*, qualification_catalog(name, category)")
 .eq("employee_id", employeeId);
 // Fetch documents
 const { data: documents } = await supabase
 .from("hr_core_employee_documents")
 .select("title, category, expires_at, created_at")
 .eq("employee_id", employeeId)
 .order("created_at", { ascending: false });
 const emp = employee as Record<string, unknown>;
 const deptName = (emp.departments as { name: string } | null)?.name ?? "—";
 const locName = (emp.locations as { name: string } | null)?.name ?? "—";
 const tenantId = (emp.tenant_id as string | null) ?? null;
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, tenantId));
 const today = fmt.date(new Date());
 // Build printable HTML
 const html = `<!DOCTYPE html>
<html lang="${locale.split("-")[0] || "de"}">
<head>
 <meta charset="UTF-8">
 <title>${t("dashboard.personnel.hrCore.employeePdf.title", { firstName: String(emp.first_name ?? ""), lastName: String(emp.last_name ?? "") })}</title>
 <style>
 * { margin: 0; padding: 0; box-sizing: border-box; }
 body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12px; color: #1a1a1a; padding: 20mm; }
 h1 { font-size: 20px; margin-bottom: 4px; }
 h2 { font-size: 14px; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #ddd; }
 .meta { color: #666; font-size: 11px; margin-bottom: 16px; }
 table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
 th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #eee; }
 th { font-weight: 600; background: #f9f9f9; width: 35%; }
 .section { margin-bottom: 16px; }
 .status { display: inline-block; padding: 2px 8px; border-radius: 3px; font-size: 11px; font-weight: 500; }
 .status-active { background: #dcfce7; color: #166534; }
 .status-inactive { background: #fee2e2; color: #991b1b; }
 .footer { margin-top: 24px; padding-top: 8px; border-top: 1px solid #ddd; font-size: 10px; color: #999; }
 @media print { body { padding: 0; } .no-print { display: none; } }
 </style>
</head>
<body>
 <div class="no-print" style="margin-bottom: 16px;">
 <button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: white; border: none; border-radius: 4px; cursor: pointer;">
 ${t("dashboard.personnel.hrCore.employeePdf.printPdf")}
 </button>
 <button onclick="window.close()" style="padding: 8px 16px; margin-left: 8px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer;">
 ${t("dashboard.personnel.hrCore.employeePdf.close")}
 </button>
 </div>
 <h1>${emp.first_name} ${emp.last_name}</h1>
 <div class="meta">
 ${t("dashboard.personnel.hrCore.employeePdf.employeeNo")}: ${emp.employee_number || "—"} &nbsp;|&nbsp;
 <span class="status ${emp.is_active ? "status-active" : "status-inactive"}">${emp.is_active ? t("common.active") : t("common.inactive")}</span>
 </div>
 <div class="section">
 <h2>${t("dashboard.personnel.hrCore.employeePdf.masterData")}</h2>
 <table>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.firstName")}</th><td>${emp.first_name || "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.lastName")}</th><td>${emp.last_name || "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.birthDate")}</th><td>${emp.birth_date ? fmt.date(emp.birth_date as string) : "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.emailPrivate")}</th><td>${emp.email || "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.emailWork")}</th><td>${emp.work_email || "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.phone")}</th><td>${emp.phone || "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.nationality")}</th><td>${emp.nationality || "—"}</td></tr>
 </table>
 </div>
 <div class="section">
 <h2>${t("dashboard.personnel.hrCore.employeePdf.organization")}</h2>
 <table>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.jobTitle")}</th><td>${emp.job_title || "—"}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.department")}</th><td>${deptName}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.location")}</th><td>${locName}</td></tr>
 <tr><th>${t("dashboard.personnel.hrCore.employeePdf.costCenter")}</th><td>${emp.cost_center_id || "—"}</td></tr>
 </table>
 </div>
 ${(employments ?? []).length > 0 ? `
 <div class="section">
 <h2>${t("dashboard.personnel.hrCore.employeePdf.employments")}</h2>
 <table>
 <tr>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.position")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.type")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.from")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.to")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.hoursPerWeek")}</th>
 </tr>
 ${(employments ?? []).map((e: Record<string, unknown>) => `
 <tr>
 <td>${e.job_title || "—"}</td>
 <td>${e.kind || "—"}</td>
 <td>${e.valid_from ? fmt.date(e.valid_from as string) : "—"}</td>
 <td>${e.valid_to ? fmt.date(e.valid_to as string) : t("dashboard.personnel.hrCore.employeePdf.ongoing")}</td>
 <td>${e.weekly_hours ?? "—"}</td>
 </tr>`).join("")}
 </table>
 </div>` : ""}
 ${(qualifications ?? []).length > 0 ? `
 <div class="section">
 <h2>${t("dashboard.personnel.hrCore.employeePdf.qualifications")}</h2>
 <table>
 <tr>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.qualification")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.category")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.status")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.validUntil")}</th>
 </tr>
 ${(qualifications ?? []).map((q: Record<string, unknown>) => {
 const cat = q.qualification_catalog as { name: string; category: string } | null;
 return `
 <tr>
 <td>${cat?.name || "—"}</td>
 <td>${cat?.category || "—"}</td>
 <td>${q.status || "—"}</td>
 <td>${q.expires_at ? fmt.date(q.expires_at as string) : t("dashboard.personnel.hrCore.employeePdf.unlimited")}</td>
 </tr>`;
 }).join("")}
 </table>
 </div>` : ""}
 ${(documents ?? []).length > 0 ? `
 <div class="section">
 <h2>${t("dashboard.personnel.hrCore.employeePdf.documents")}</h2>
 <table>
 <tr>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.docTitle")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.docCategory")}</th>
 <th style="width:auto">${t("dashboard.personnel.hrCore.employeePdf.docExpiry")}</th>
 </tr>
 ${(documents ?? []).map((d: Record<string, unknown>) => `
 <tr>
 <td>${d.title || "—"}</td>
 <td>${d.category || "—"}</td>
 <td>${d.expires_at ? fmt.date(d.expires_at as string) : "—"}</td>
 </tr>`).join("")}
 </table>
 </div>` : ""}
 <div class="footer">
 ${t("dashboard.personnel.hrCore.employeePdf.createdOn")} ${today} | ${t("dashboard.personnel.hrCore.employeePdf.footer")}
 </div>
</body>
</html>`;
 return new NextResponse(html, {
 headers: { "Content-Type": "text/html; charset=utf-8" },
 });
}
