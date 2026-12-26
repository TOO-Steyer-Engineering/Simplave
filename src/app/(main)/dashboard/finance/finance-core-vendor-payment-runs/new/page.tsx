import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { listVendorPaymentCapableAccountsAsCompanyBankAccounts } from "@/lib/company/vendor-payment-run-service";
import { CompanyBankSelector } from "@/components/company/CompanyBankSelector";
import { CreateVendorPaymentRunForm } from "./CreateVendorPaymentRunForm";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

export default async function NewVendorPaymentRunPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const { t } = await getServerTranslator();
  const accounts = await listVendorPaymentCapableAccountsAsCompanyBankAccounts(supabase, tenantId);

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("financeVendorPaymentRun.newRun")} description={t("financeVendorPaymentRun.subtitle")} />

      <div className="ui-section">
        <CreateVendorPaymentRunForm accounts={accounts} />
      </div>
    </div>
  );
}
