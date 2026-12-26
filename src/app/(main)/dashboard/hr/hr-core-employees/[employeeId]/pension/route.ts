import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
export async function POST(
 req: NextRequest,
 { params }: { params: Promise<{ employeeId: string }> }
) {
 try {
 const { employeeId } = await params;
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
 // Check role
 const { data: profile } = await supabase
 .from("profiles")
 .select("role")
 .eq("id", user.id)
 .maybeSingle();
 if (!profile || !["admin", "hr"].includes(profile.role)) {
 return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
 }
 const body = await req.json();
 const { pension_participation, pension_employee_contribution } = body;
 const { error } = await supabase
 .from("hr_core_employees")
 .update({
 pension_participation: pension_participation ?? false,
 pension_employee_contribution: pension_employee_contribution ?? 0,
 })
 .eq("id", employeeId);
 if (error) {
 return NextResponse.json({ error: error.message }, { status: 500 });
 }
 return NextResponse.json({ success: true });
 } catch (err) {
 console.error("Pension update error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.internalError") }, { status: 500 });
 }
}
