import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { hasAddonAccess } from "@/lib/plus/requireAddonAccess";
import { listReceivablesSavedViews } from "../_actions/receivables-saved-views";
import type { AgingBucket, ReceivablesStatus } from "@/lib/finance/open-items-service";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { loadOpenItemsPageData } from "./_lib/open-items-loader";
import { FinanceOpenItemsClient } from "./FinanceOpenItemsClient";

export default async function OpenItemsPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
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

  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("openItems", params));
  }
  const [financePlusEnabled, { t }] = await Promise.all([
    hasAddonAccess("finance_plus", supabase),
    getServerTranslator(),
  ]);

  const savedViewsPack = financePlusEnabled
    ? await listReceivablesSavedViews("open_items")
    : { views: [] };

  const data = await loadOpenItemsPageData(supabase, tenantId, params, savedViewsPack.views);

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
    <FinanceOpenItemsClient
      data={data}
      financePlusEnabled={financePlusEnabled}
      statusLabels={statusLabels}
      priorityLabels={{
        high: t("financeOpenItems.priorityHigh"),
        medium: t("financeOpenItems.priorityMedium"),
        low: t("financeOpenItems.priorityLow"),
      }}
      agingLabels={agingLabels}
    />
  );
}
