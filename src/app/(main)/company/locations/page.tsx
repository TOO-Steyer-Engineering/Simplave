import { getTenantContext } from "@/lib/getTenantContext";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { CompanyPageMain } from "@/components/company/CompanyPage";
import { LocationsListClient } from "./LocationsListClient";

export default async function CompanyLocationsPage() {
  const { profile } = await getTenantContext();
  const supabase = await createClient();
  const { t } = await getServerTranslator();

  const { data: locations, error } = await supabase
    .from("locations")
    .select(
      "id, tenant_id, name, type, code, city, country, postal_code, street, house_no, legal_entity_id, created_at",
    )
    .eq("tenant_id", profile.tenant_id)
    .order("created_at", { ascending: false });

  const { data: legalEntities } = await supabase
    .from("hr_core_legal_entities")
    .select("id, name, is_primary")
    .eq("tenant_id", profile.tenant_id)
    .order("name");

  if (error) {
    return (
      <div className="space-y-4">
        <div className="ui-section">
          <p className="mt-2 text-sm text-[var(--status-bad-fg)]">
            {t("common.error")}: {error.message}
          </p>
        </div>
      </div>
    );
  }

  return (
    <CompanyPageMain className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <LocationsListClient
          locations={locations ?? []}
          legalEntities={legalEntities ?? []}
        />
      </div>
    </CompanyPageMain>
  );
}
