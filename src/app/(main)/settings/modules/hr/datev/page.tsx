import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireHrRead } from "@/lib/permissions/requirePermission";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { DatevSettingsClient, type DatevTarget, type InputCode } from "./DatevSettingsClient";

export default async function HrDatevSettingsPage() {
  const supabase = await createClient();

  await requireHrRead(supabase, "/dashboard?error=forbidden");
  if (shouldRedirectToDashboardForRoleDenial(true, null)) redirect("/dashboard");

  const { data: hm } = await supabase.rpc("hr_core_can_manage");
  const canConfigure = hm === true;

  const [targetsRes, codesRes] = await Promise.all([
    supabase.from("hr_core_datev_targets").select("*").eq("is_active", true).order("name"),
    supabase.from("hr_core_payroll_input_codes").select("*").eq("is_active", true).order("sort_order"),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DatevSettingsClient
        initialTargets={(targetsRes.data ?? []) as DatevTarget[]}
        inputCodes={(codesRes.data ?? []) as InputCode[]}
        canConfigure={canConfigure}
      />
    </div>
  );
}
