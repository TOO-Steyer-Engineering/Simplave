import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getVendorPaymentRunReportingData } from "@/lib/company/vendor-payment-run-reporting";
import {
  listVendorPaymentCapableAccountsAsCompanyBankAccounts,
  listVendorPaymentRuns,
} from "@/lib/company/vendor-payment-run-service";
import { getPrimaryCompanyBankAccount } from "@/lib/company/company-banking";
import { getVendorPaymentGovernanceAggregates } from "@/lib/company/vendor-payment-governance-service";
import { parseVendorPaymentReportingQuery } from "@/lib/finance/vendor-payment-reporting-query";
import { VendorPaymentReportingClient } from "./VendorPaymentReportingClient";

export default async function VendorPaymentReportingPage({
  searchParams,
}: {
  searchParams: Promise<{
    lifecycle?: string;
    lifecycle_bucket?: string;
    closure?: string;
    finalization_status?: string;
    aging_bucket?: string;
    has_open_exceptions?: string;
    ready_for_finalization?: string;
    submission_gap?: string;
    execution_gap?: string;
    reconciliation_gap?: string;
    bank?: string;
    export_profile?: string;
    date_from?: string;
    date_to?: string;
    only_exceptions?: string;
    governance_status?: string;
    approval_gap?: string;
  }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const params = await searchParams;
  const query = parseVendorPaymentReportingQuery(params);

  const { aggregates, rows } = await getVendorPaymentRunReportingData(supabase, tenantId, query);

  const [bankAccounts, primaryBank, govAggregates, allRuns] = await Promise.all([
    listVendorPaymentCapableAccountsAsCompanyBankAccounts(supabase, tenantId),
    getPrimaryCompanyBankAccount(supabase, tenantId),
    getVendorPaymentGovernanceAggregates(supabase, tenantId),
    listVendorPaymentRuns(supabase, tenantId),
  ]);

  const exportProfiles = [...new Set(allRuns.map((r) => r.exportProfileCode).filter(Boolean))];

  return (
    <VendorPaymentReportingClient
      aggregates={aggregates}
      govAggregates={govAggregates}
      rows={rows}
      query={query}
      bankAccountOptions={bankAccounts.map((account) => ({
        value: account.id,
        label: account.accountLabel,
      }))}
      exportProfileOptions={exportProfiles.map((profileCode) => ({
        value: profileCode!,
        label: profileCode!,
      }))}
      rollout={{
        hasCompanyPrimary: Boolean(primaryBank),
        vendorPaymentAccountCount: bankAccounts.length,
        exportProfileCount: exportProfiles.length,
        openProblematicRuns: aggregates.exceptionRuns ?? 0,
        finalizationGaps: aggregates.reconciledNotFinalized ?? 0,
        preparedOnlyExport: true,
      }}
    />
  );
}
