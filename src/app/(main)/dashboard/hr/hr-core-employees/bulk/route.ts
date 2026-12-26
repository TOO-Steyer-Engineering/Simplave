import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
export async function POST(request: NextRequest) {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Auth check
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Role check (admin or hr only)
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as { roles: { name: string }[] | null }[])
 .flatMap((r) => r.roles ?? [])
 .map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canAccess) {
 return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
 }
 try {
 const body = await request.json();
 const { action, employee_ids, value } = body as {
 action: string;
 employee_ids: string[];
 value: string | null;
 };
 if (!action || !Array.isArray(employee_ids) || employee_ids.length === 0) {
 return NextResponse.json({ error: t("api.errors.invalidParameters") }, { status: 400 });
 }
 // Validate UUIDs
 const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if (!employee_ids.every((id) => uuidRegex.test(id))) {
 return NextResponse.json({ error: t("api.errors.invalidEmployeeIds") }, { status: 400 });
 }
 let updateData: Record<string, unknown> = {};
 switch (action) {
 case "activate":
 updateData = { is_active: true, status: "ACTIVE" };
 break;
 case "deactivate":
 updateData = { is_active: false, status: "INACTIVE" };
 break;
 case "change_department":
 if (!value) return NextResponse.json({ error: t("api.errors.departmentRequired") }, { status: 400 });
 updateData = { department_id: value };
 break;
 case "change_location":
 if (!value) return NextResponse.json({ error: t("api.errors.locationRequired") }, { status: 400 });
 updateData = { location_id: value };
 break;
 default:
 return NextResponse.json({ error: t("api.errors.unknownAction") }, { status: 400 });
 }
 const { error, count } = await supabase
 .from("hr_core_employees")
 .update(updateData)
 .in("id", employee_ids);
 if (error) {
 return NextResponse.json({ error: error.message }, { status: 500 });
 }
 return NextResponse.json({ success: true, count: count ?? employee_ids.length });
 } catch (err) {
 console.error("Bulk action error:", err);
 return NextResponse.json({ error: t("api.errors.internalError") }, { status: 500 });
 }
}
