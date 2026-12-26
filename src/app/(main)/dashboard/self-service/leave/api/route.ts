import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { notifyHrLeaveSubmitted } from "@/lib/notifications/notify-hr-leave";
type LeaveType = {
 id: string;
 code: string;
 name: string;
 color: string;
 category: string;
 requires_reason: boolean;
 is_paid: boolean;
};
export async function GET() {
 try {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 const {
 data: { user },
 error: authErr,
 } = await supabase.auth.getUser();
 if (authErr || !user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Find employee for this user
 const { data: employee } = await supabase
 .from("hr_core_employees")
 .select("id, tenant_id, manager_employee_id")
 .eq("user_id", user.id)
 .maybeSingle();
 if (!employee) {
 return NextResponse.json({ error: t("api.errors.noEmployeeProfile") }, { status: 404 });
 }
 const currentYear = new Date().getFullYear();
 const today = new Date().toISOString().slice(0, 10);
 // Check if default leave types exist, create if not
 const { data: existingTypes } = await supabase
 .from("hr_core_leave_types")
 .select("id")
 .limit(1);
 if (!existingTypes || existingTypes.length === 0) {
 // Create default leave types
 const defaultTypes = [
 { code: "PAID", name: "Bezahlter Urlaub", category: "PAID", color: "#22C55E", is_paid: true, requires_approval: true, requires_reason: false },
 { code: "SPECIAL", name: "Sonderurlaub", category: "SPECIAL", color: "#3B82F6", is_paid: true, requires_approval: true, requires_reason: true },
 { code: "UNPAID", name: "Unbezahlter Urlaub", category: "UNPAID", color: "#F59E0B", is_paid: false, requires_approval: true, requires_reason: false },
 ];
 // Anlegen der Standardarten als Server: Urlaubsarten verwaltet sonst nur HR (B-21).
 const service = await createServiceRoleClient();
 for (const lt of defaultTypes) {
 await service.from("hr_core_leave_types").insert({
 tenant_id: employee.tenant_id,
 ...lt,
 });
 }
 }
 // Load data in parallel
 const [leaveTypesRes, requestsRes, balancesRes, flextimeRes, overtimeRes] = await Promise.all([
 supabase
 .from("hr_core_leave_types")
 .select("id, code, name, color, category, requires_reason, is_paid")
 .eq("is_active", true)
 .order("name"),
 supabase
 .from("hr_core_leave_requests")
 .select("id, start_date, end_date, days_count, status, reason, special_reason, rejection_reason, submitted_at, hr_core_leave_types(name, color, category)")
 .eq("employee_id", employee.id)
 .order("submitted_at", { ascending: false })
 .limit(50),
 supabase
 .from("hr_core_leave_balances")
 .select("id, year, entitlement, used, carried_over, adjustment, hr_core_leave_types(name, category)")
 .eq("employee_id", employee.id)
 .gte("year", currentYear - 1)
 .order("year", { ascending: false }),
 // Flextime requests
 supabase
 .from("hr_core_flextime_requests")
 .select("id, request_date, hours_requested, reason, status, rejection_reason, submitted_at")
 .eq("employee_id", employee.id)
 .order("submitted_at", { ascending: false })
 .limit(30),
 // Overtime balance (current month)
 supabase
 .from("hr_core_overtime_balances")
 .select("*")
 .eq("employee_id", employee.id)
 .order("year_month", { ascending: false })
 .limit(3),
 ]);
 // Calculate current overtime if no balance exists
 let currentOvertime = 0;
 if (overtimeRes.data && overtimeRes.data.length > 0) {
 currentOvertime = overtimeRes.data[0].balance ?? 0;
 }
 // Calculate pending leave days (approved but not yet taken)
 const pendingLeaveDays = (requestsRes.data ?? [])
 .filter((r: { status: string; start_date: string }) => r.status === "APPROVED" && r.start_date >= today)
 .reduce((acc: number, r: { days_count: number }) => acc + r.days_count, 0);
 return NextResponse.json({
 leaveTypes: leaveTypesRes.data ?? [],
 requests: requestsRes.data ?? [],
 balances: balancesRes.data ?? [],
 flextimeRequests: flextimeRes.data ?? [],
 overtimeBalance: currentOvertime,
 pendingLeaveDays,
 managerId: employee.manager_employee_id,
 });
 } catch (err) {
 console.error("Leave API GET error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.internalError") }, { status: 500 });
 }
}
export async function POST(req: NextRequest) {
 try {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 const {
 data: { user },
 error: authErr,
 } = await supabase.auth.getUser();
 if (authErr || !user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Find employee for this user
 const { data: employee } = await supabase
 .from("hr_core_employees")
 .select("id, tenant_id, manager_employee_id")
 .eq("user_id", user.id)
 .maybeSingle();
 if (!employee) {
 return NextResponse.json({ error: t("api.errors.noEmployeeProfile") }, { status: 404 });
 }
 const formData = await req.formData();
 const request_type = formData.get("request_type") as string; // "leave" or "flextime"
 if (request_type === "flextime") {
 // Handle flextime request
 const request_date = formData.get("request_date") as string;
 const hours_requested = parseFloat(formData.get("hours_requested") as string);
 const reason = (formData.get("reason") as string) || null;
 if (!request_date || !hours_requested) {
 return NextResponse.json({ error: t("api.errors.requiredFieldsMissing") }, { status: 400 });
 }
 if (hours_requested <= 0 || hours_requested > 10) {
 return NextResponse.json({ error: t("api.errors.hoursMustBeBetween0And10") }, { status: 400 });
 }
 const { data: flextimeRow, error: insertErr } = await supabase
 .from("hr_core_flextime_requests")
 .insert({
 tenant_id: employee.tenant_id,
 employee_id: employee.id,
 request_date,
 hours_requested,
 reason,
 status: "PENDING",
 })
 .select("id")
 .single();
 if (insertErr) {
 console.error("Flextime request insert error:", insertErr);
 return NextResponse.json({ error: insertErr.message }, { status: 500 });
 }
 if (flextimeRow?.id) {
 await notifyHrLeaveSubmitted({
 tenantId: employee.tenant_id,
 actorUserId: user.id,
 requestId: flextimeRow.id,
 kind: "flextime",
 managerEmployeeId: employee.manager_employee_id,
 });
 }
 return NextResponse.json({ success: true, type: "flextime" });
 }
 // Handle leave request
 const leave_type_id = formData.get("leave_type_id") as string;
 const start_date = formData.get("start_date") as string;
 const end_date = formData.get("end_date") as string;
 const days_count = parseFloat(formData.get("days_count") as string);
 const reason = (formData.get("reason") as string) || null;
 const special_reason = (formData.get("special_reason") as string) || null;
 if (!leave_type_id || !start_date || !end_date || !days_count) {
 return NextResponse.json({ error: t("api.errors.requiredFieldsMissing") }, { status: 400 });
 }
 if (start_date > end_date) {
 return NextResponse.json({ error: t("api.errors.startDateBeforeEndDate") }, { status: 400 });
 }
 if (days_count <= 0) {
 return NextResponse.json({ error: t("api.errors.daysMustBePositive") }, { status: 400 });
 }
 // Check if special reason is required
 const { data: leaveType } = await supabase
 .from("hr_core_leave_types")
 .select("requires_reason, category")
 .eq("id", leave_type_id)
 .maybeSingle();
 if (leaveType?.requires_reason && !special_reason) {
 return NextResponse.json({ error: t("api.errors.reasonRequiredForSpecialLeave") }, { status: 400 });
 }
 const { data: leaveRow, error: insertErr } = await supabase
 .from("hr_core_leave_requests")
 .insert({
 tenant_id: employee.tenant_id,
 employee_id: employee.id,
 leave_type_id,
 start_date,
 end_date,
 days_count,
 reason,
 special_reason,
 status: "PENDING",
 })
 .select("id")
 .single();
 if (insertErr) {
 console.error("Leave request insert error:", insertErr);
 return NextResponse.json({ error: insertErr.message }, { status: 500 });
 }
 if (leaveRow?.id) {
 await notifyHrLeaveSubmitted({
 tenantId: employee.tenant_id,
 actorUserId: user.id,
 requestId: leaveRow.id,
 kind: "leave",
 managerEmployeeId: employee.manager_employee_id,
 });
 }
 return NextResponse.json({ success: true, type: "leave" });
 } catch (err) {
 console.error("Leave API POST error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.internalError") }, { status: 500 });
 }
}
export async function DELETE(req: NextRequest) {
 try {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 const {
 data: { user },
 error: authErr,
 } = await supabase.auth.getUser();
 if (authErr || !user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Find employee for this user
 const { data: employee } = await supabase
 .from("hr_core_employees")
 .select("id")
 .eq("user_id", user.id)
 .maybeSingle();
 if (!employee) {
 return NextResponse.json({ error: t("api.errors.noEmployeeProfile") }, { status: 404 });
 }
 const body = await req.json();
 const { requestId, requestType } = body;
 if (!requestId) {
 return NextResponse.json({ error: t("api.errors.requestIdMissing") }, { status: 400 });
 }
 if (requestType === "flextime") {
 const { error: updateErr } = await supabase
 .from("hr_core_flextime_requests")
 .update({ status: "CANCELLED" })
 .eq("id", requestId)
 .eq("employee_id", employee.id)
 .eq("status", "PENDING");
 if (updateErr) {
 return NextResponse.json({ error: updateErr.message }, { status: 500 });
 }
 } else {
 const { error: updateErr } = await supabase
 .from("hr_core_leave_requests")
 .update({ status: "CANCELLED" })
 .eq("id", requestId)
 .eq("employee_id", employee.id)
 .eq("status", "PENDING");
 if (updateErr) {
 return NextResponse.json({ error: updateErr.message }, { status: 500 });
 }
 }
 return NextResponse.json({ success: true });
 } catch (err) {
 console.error("Leave API DELETE error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.internalError") }, { status: 500 });
 }
}
