import { CompanyHint, CompanyPageHeader, CompanyPageMain } from "@/components/company/CompanyPage";
import { getTenantContext } from "@/lib/getTenantContext";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import { CostCentersListClient } from "./CostCentersListClient";

export default async function CompanyCostCentersPage() {
  const { profile } = await getTenantContext();
  const supabase = await createClient();
  const { t, locale } = await getServerTranslator(profile.tenant_id);

  const costCenters = await listCostCenters(supabase, { locale, activeOnly: false });

  return (
    <CompanyPageMain className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <CompanyPageHeader title={t("org.costCenters")} description={t("org.costCentersDesc")} />
      <CompanyHint>{t("org.costCentersHrPlus")}</CompanyHint>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <CostCentersListClient costCenters={costCenters} />
      </div>
    </CompanyPageMain>
  );
}
