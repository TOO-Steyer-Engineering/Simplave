import { getTenantContext } from "@/lib/getTenantContext";
import { CompanyLegalEntitiesClient } from "./CompanyLegalEntitiesClient";

export default async function CompanyLegalEntitiesPage() {
  const { profile } = await getTenantContext();
  return <CompanyLegalEntitiesClient tenantId={profile.tenant_id} />;
}
