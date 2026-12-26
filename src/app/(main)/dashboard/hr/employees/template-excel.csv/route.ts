import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { buildEmployeeRegistry, toCsv } from "@/lib/hr/employeeRegistry";
export async function GET() {
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) return new Response("Unauthorized", { status: 401 });
 const can = await hasPermission(supabase, "hr.manage");
 if (!can) return new Response("Forbidden", { status: 403 });
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const cols = await buildEmployeeRegistry(supabase);
 const header = cols.map((c) => c.labelKey ? t(c.labelKey) : (c.label ?? c.key));
 const csv = toCsv([header, header.map(() => "")], ";");
 return new Response("\ufeff" + csv + "\n", {
 status: 200,
 headers: {
 "content-type": "text/csv; charset=utf-8",
 "content-disposition": "attachment; filename=\"template-excel.csv\"",
 },
 });
}
