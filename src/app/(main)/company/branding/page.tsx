import { createClient } from "@/lib/database/server";
import { listCompanyBankAccountsForTenant } from "@/lib/company/company-banking";
import { getTenantContext } from "@/lib/getTenantContext";
import { loadBranding } from "./actions";
import {
  listLetterheadDocumentTypes,
  listLetterheadProfiles,
} from "./letterhead-profile-actions";
import { loadMailSignatureTemplate } from "./signature-actions";
import { BrandingClient } from "./BrandingClient";

export default async function CompanyBrandingPage() {
  const { branding } = await loadBranding();
  const { profile } = await getTenantContext();
  const tenantId = profile.tenant_id;
  let accounts: Awaited<ReturnType<typeof listCompanyBankAccountsForTenant>> = [];
  if (tenantId) {
    const supabase = await createClient();
    accounts = await listCompanyBankAccountsForTenant(supabase, tenantId);
  }

  const [{ documentTypes }, { profiles }, mailSignature] = await Promise.all([
    listLetterheadDocumentTypes(),
    listLetterheadProfiles(),
    loadMailSignatureTemplate(),
  ]);

  return (
    <BrandingClient
      initialBranding={branding}
      companyBankAccounts={accounts}
      initialDocumentTypes={documentTypes}
      initialLetterheadProfiles={profiles}
      initialMailSignature={mailSignature}
      tenantId={tenantId}
    />
  );
}
