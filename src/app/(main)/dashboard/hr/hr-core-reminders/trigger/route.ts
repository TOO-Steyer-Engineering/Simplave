import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
type RoleJoinRow = { roles: { name: string }[] | null };
/**
 * HR-Core Feature: Trigger reminder processing
 * This endpoint can be called manually or via a cron job
 * to process due reminders and create notifications.
 *
 * Usage (cron): POST /dashboard/hr/hr-core-reminders/trigger
 * Usage (manual): POST from admin UI
 */
export async function POST(request: NextRequest) {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Auth check
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Role check - admin only
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 if (!roleNames.includes("admin")) {
 return NextResponse.json({ error: t("api.errors.adminAccessRequired") }, { status: 403 });
 }
 // Call the stored function to process reminders
 const { data, error } = await supabase.rpc("hr_core_process_reminders");
 if (error) {
 return NextResponse.json({ error: error.message }, { status: 500 });
 }
 return NextResponse.json({
 success: true,
 reminders_processed: data ?? 0,
 triggered_at: new Date().toISOString(),
 });
}
