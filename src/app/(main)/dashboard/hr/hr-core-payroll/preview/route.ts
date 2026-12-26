import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
type RoleJoinRow = { roles: { name: string }[] | null };
/**
 * HR-Core Feature: Payroll Period Preview
 * Returns a JSON summary for a given pay period, showing all employees,
 * their input lines, totals, and validation warnings.
 */
export async function GET(request: NextRequest) {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 if (!roleNames.includes("admin") && !roleNames.includes("hr")) {
 return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
 }
 const { searchParams } = new URL(request.url);
 const periodId = searchParams.get("period_id");
 if (!periodId) {
 return NextResponse.json({ error: t("api.errors.periodIdRequired") }, { status: 400 });
 }
 // Fetch the period
 const { data: period, error: periodErr } = await supabase
 .from("hr_core_pay_periods")
 .select("*")
 .eq("id", periodId)
 .maybeSingle();
 if (periodErr || !period) {
 return NextResponse.json({ error: t("api.errors.periodNotFound") }, { status: 404 });
 }
 // Fetch all payroll inputs for this period with their lines
 const { data: inputs } = await supabase
 .from("hr_core_payroll_inputs")
 .select(`
 id,
 employment_id,
 hr_core_employees(id, first_name, last_name, employee_number),
 hr_core_payroll_input_lines(
 id,
 code_id,
 hr_core_payroll_input_codes(code, label, wage_type),
 quantity,
 amount,
 note
 )
 `)
 .eq("pay_period_id", periodId);
 // Build preview data
 type EmployeeSummary = {
 employee_id: string;
 employee_name: string;
 employee_number: string;
 lines: {
 code: string;
 label: string;
 wage_type: string;
 quantity: number;
 amount: number;
 note: string;
 }[];
 total_amount: number;
 total_quantity: number;
 warnings: string[];
 };
 const employeeSummaries: EmployeeSummary[] = [];
 for (const input of (inputs ?? []) as unknown as Record<string, unknown>[]) {
 const emp = input.hr_core_employees as { id: string; first_name: string; last_name: string; employee_number: string } | null;
 const lines = (input.hr_core_payroll_input_lines ?? []) as {
 id: string;
 code_id: string;
 hr_core_payroll_input_codes: { code: string; label: string; wage_type: string } | null;
 quantity: number;
 amount: number;
 note: string;
 }[];
 const mappedLines = lines.map((l) => ({
 code: l.hr_core_payroll_input_codes?.code ?? "",
 label: l.hr_core_payroll_input_codes?.label ?? "",
 wage_type: l.hr_core_payroll_input_codes?.wage_type ?? "",
 quantity: l.quantity ?? 0,
 amount: l.amount ?? 0,
 note: l.note ?? "",
 }));
 const totalAmount = mappedLines.reduce((sum, l) => sum + l.amount, 0);
 const totalQuantity = mappedLines.reduce((sum, l) => sum + l.quantity, 0);
 // Validation warnings
 const warnings: string[] = [];
 if (mappedLines.length === 0) {
 warnings.push(t("api.errors.payrollPreviewNoLines"));
 }
 if (totalAmount <= 0) {
 warnings.push(t("api.errors.payrollPreviewTotalZeroOrNegative"));
 }
 if (totalAmount > 50000) {
 warnings.push(t("api.errors.payrollPreviewTotalOverLimit"));
 }
 employeeSummaries.push({
 employee_id: emp?.id ?? "",
 employee_name: emp ? `${emp.first_name} ${emp.last_name}` : t("api.errors.unknownEmployee"),
 employee_number: emp?.employee_number ?? "",
 lines: mappedLines,
 total_amount: totalAmount,
 total_quantity: totalQuantity,
 warnings,
 });
 }
 // Overall summary
 const overallTotal = employeeSummaries.reduce((sum, e) => sum + e.total_amount, 0);
 const employeesWithWarnings = employeeSummaries.filter((e) => e.warnings.length > 0).length;
 const totalWarnings = employeeSummaries.reduce((sum, e) => sum + e.warnings.length, 0);
 return NextResponse.json({
 period: {
 id: period.id,
 year: period.year,
 month: period.month,
 status: period.status,
 },
 summary: {
 employee_count: employeeSummaries.length,
 total_amount: overallTotal,
 employees_with_warnings: employeesWithWarnings,
 total_warnings: totalWarnings,
 },
 employees: employeeSummaries.sort((a, b) => a.employee_name.localeCompare(b.employee_name)),
 });
}
