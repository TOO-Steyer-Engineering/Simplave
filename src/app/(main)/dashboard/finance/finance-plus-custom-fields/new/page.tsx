import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function NewCustomFieldPage() {
 const supabase = await createClient();
 const { t } = await getServerTranslator();
 const { data: { user }, error: userErr } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("gf") || roleNames.includes("office") || roleNames.includes("finance");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 return (
 <div className="space-y-4">
 <ShellPageTitle title={t("financeCustomFields.newField")} description={t("financeCustomFields.subtitle")} />
  
 <div className="ui-section">
 <p className="text-sm text-[var(--shell-text-muted)]">
 {t("common.comingSoon")}
 </p>
 <div className="mt-4">
  </div>
 </div>
 </div>
 );
}
