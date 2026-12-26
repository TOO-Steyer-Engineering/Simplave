import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import ImportPreviewClient from "./ImportPreviewClient";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function EmployeesImportPage() {
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 return <ImportPreviewClient />;
}
