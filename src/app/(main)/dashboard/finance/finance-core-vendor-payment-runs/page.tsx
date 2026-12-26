import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { listVendorPaymentRuns } from "@/lib/company/vendor-payment-run-service";
import {
  getGovernanceStatusForRuns,
  type VendorPaymentRunGovernanceRowInfo,
} from "@/lib/company/vendor-payment-governance-service";
import { parseVendorPaymentRunListQuery } from "@/lib/finance/vendor-payment-run-list-query";
import { VendorPaymentRunsClient } from "./VendorPaymentRunsClient";

export default async function VendorPaymentRunsListPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    governance?: string;
    q?: string;
    ok?: string;
    error?: string;
  }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { t } = await getServerTranslator();
  const params = await searchParams;
  const query = parseVendorPaymentRunListQuery(params);

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const runs = await listVendorPaymentRuns(supabase, tenantId);

  const govMapEntries = await getGovernanceStatusForRuns(
    supabase,
    tenantId,
    runs.map((r) => ({
      id: r.id,
      bankAccountId: r.bankAccountId,
      exportProfileCode: r.exportProfileCode,
      bankSubmissionStatus: r.bankSubmissionStatus,
    })),
  );

  const govMapRecord: Record<string, VendorPaymentRunGovernanceRowInfo> = {};
  for (const [id, info] of govMapEntries) {
    govMapRecord[id] = info;
  }

  const statusLabels: Record<string, string> = {
    draft: t("financeVendorPaymentRun.statusDraft"),
    validated: t("financeVendorPaymentRun.statusValidated"),
    exported: t("financeVendorPaymentRun.statusExported"),
    cancelled: t("financeVendorPaymentRun.statusCancelled"),
  };

  return (
    <VendorPaymentRunsClient
      runs={runs}
      govMap={govMapRecord}
      query={query}
      statusLabels={statusLabels}
      flashOk={params.ok}
      flashError={params.error ? decodeURIComponent(params.error) : undefined}
    />
  );
}
