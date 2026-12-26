import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { buildEmployeeRegistry, toCsv } from "@/lib/hr/employeeRegistry";
type RoleJoinRow = { roles: { name: string }[] | null };
function flattenRoleNames(rows: RoleJoinRow[] | null | undefined): string[] {
 const rr = (rows ?? []) as RoleJoinRow[];
 return rr.flatMap((r) => r.roles ?? []).map((x) => x.name);
}
export async function GET() {
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) return new Response("Unauthorized", { status: 401 });
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = flattenRoleNames(roleRes.data as unknown as RoleJoinRow[]);
 const can = roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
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
