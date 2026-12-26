import { getServerTranslator } from "@/i18n/server";
import { CompanyPageHeader, CompanyPageMain } from "@/components/company/CompanyPage";
import { CompanyProfileForm } from "./CompanyProfileForm";
import { loadCompanyProfileData } from "./actions";

export default async function CompanyProfilePage() {
  const data = await loadCompanyProfileData();
  const { t } = await getServerTranslator(data.tenant_id);

  if (data.error_code) {
    return (
      <CompanyPageMain>
        <CompanyPageHeader title={t("nav.companyProfile")} />
        <p className="text-sm text-destructive">{t("errors.codes.TENANT_NOT_SET")}</p>
      </CompanyPageMain>
    );
  }

  return (
    <CompanyPageMain>
      <CompanyPageHeader title={t("nav.companyProfile")} />
      <CompanyProfileForm
        key={data.tenant_id ?? "no-tenant"}
        initialCompanyProfile={data.companyProfile}
        initialHqLocation={data.hqLocation}
        initialTaxData={data.primaryLegalEntityTaxData}
        initialLegalForm={data.primaryLegalForm}
        legalForms={data.legalForms}
      />
    </CompanyPageMain>
  );
}
