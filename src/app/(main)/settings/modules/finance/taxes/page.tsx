import { createClient } from "@/lib/database/server";
import { loadTaxProfiles } from "@/lib/finance/tax/tax-profiles.server";
import { TAX_PROFILE_TEMPLATES } from "@/lib/finance/tax/tax-templates";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { TaxSettingsClient } from "./TaxSettingsClient";

export default async function FinanceTaxSettingsPage() {
  const supabase = await createClient();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canConfigure = (await hasAnyPermission(supabase, ["finance.manage"])) || (await hasPlusAdmin());
  const [{ profiles, rates, companyProfileId }, { data: countries }] = await Promise.all([
    loadTaxProfiles(supabase),
    supabase.schema("core").from("countries").select("code, name").order("name"),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TaxSettingsClient
        profiles={profiles}
        rates={rates}
        companyProfileId={companyProfileId}
        countries={(countries ?? []) as { code: string; name: string }[]}
        templateCountries={TAX_PROFILE_TEMPLATES.map((tpl) => tpl.countryCode)}
        canConfigure={canConfigure}
      />
    </div>
  );
}
