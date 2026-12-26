import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { loadReceivablesReportingPageData } from "@/lib/finance/receivables-reporting-loader";
import type { AgingBucket, ReceivablesStatus } from "@/lib/finance/open-items-service";
import { hasAddonAccess } from "@/lib/plus/requireAddonAccess";
import { FinanceReceivablesReportingClient } from "./FinanceReceivablesReportingClient";

export default async function ReceivablesReportingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const [data, regionalSettings, financePlusEnabled, { t }] = await Promise.all([
    loadReceivablesReportingPageData(supabase, tenantId),
    loadEffectiveRegionalSettings(supabase, tenantId),
    hasAddonAccess("finance_plus", supabase),
    getServerTranslator(),
  ]);

  const statusLabels: Record<ReceivablesStatus, string> = {
    open: t("financeOpenItems.statusOpen"),
    partial: t("financeOpenItems.statusPartial"),
    overdue: t("financeOpenItems.statusOverdue"),
    settled: t("financeOpenItems.statusOpen"),
  };

  const agingLabels: Record<AgingBucket, string> = {
    current: t("financeOpenItems.agingCurrent"),
    "1_30": t("financeOpenItems.aging1_30"),
    "31_60": t("financeOpenItems.aging31_60"),
    "61_90": t("financeOpenItems.aging61_90"),
    "90_plus": t("financeOpenItems.aging90_plus"),
  };

  return (
    <FinanceReceivablesReportingClient
      data={data}
      displayCurrencyCode={regionalSettings.defaultCurrencyCode}
      financePlusEnabled={financePlusEnabled}
      statusLabels={statusLabels}
      agingLabels={agingLabels}
    />
  );
}
