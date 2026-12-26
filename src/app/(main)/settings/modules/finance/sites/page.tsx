import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { FinanceSitesLocationsClient } from "./FinanceSitesLocationsClient";

export default async function FinanceSitesLocationsPage() {
  const supabase = await createClient();

  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canAccess = true;
  if (shouldRedirectToDashboardForRoleDenial(canAccess, null)) redirect("/dashboard");

  const { data: fr } = await supabase.rpc("has_finance_role");
  const canConfigure = fr === true;

  const { data: sitesData } = await supabase
    .schema("core")
    .from("sites")
    .select("id, code, name, location_id")
    .order("name", { ascending: true });

  const { data: locData } = await supabase
    .from("locations")
    .select("id, name")
    .order("name", { ascending: true });

  const sites = (sitesData ?? []) as Array<{
    id: string;
    code: string;
    name: string;
    location_id: string | null;
  }>;
  const locations = (locData ?? []) as Array<{ id: string; name: string }>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FinanceSitesLocationsClient
        sites={sites}
        locations={locations}
        canConfigure={canConfigure}
      />
    </div>
  );
}
