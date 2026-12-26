import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { TimeTrackingClient } from "./TimeTrackingClient";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function TimeTrackingPage() {
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 // HR+ License Check - Block access if not licensed
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 return (
  <Suspense fallback={null}>
    <TimeTrackingClient />
  </Suspense>
 );
}
