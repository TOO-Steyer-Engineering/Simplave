import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission } from "@/lib/permissions/requirePermission";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import {
  getAiDraftViews,
  getDunningCustomerOptions,
  isAiAssistantAvailable,
} from "@/lib/ai/ai-ui-data";
import FinanceDunningClient, { type DunningListRow } from "./FinanceDunningClient";

export default async function DunningListPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("dunning", params));
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  const { data: dunnings } = await supabase
    .schema("finance")
    .from("dunning_notices")
    .select("id, dunning_number, status, dunning_level, due_date, issue_date, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const items: DunningListRow[] = (dunnings ?? []).map((d) => ({
    id: d.id,
    dunning_number: d.dunning_number,
    status: d.status,
    dunning_level: d.dunning_level,
    due_date: d.due_date,
    issue_date: d.issue_date,
  }));

  const aiTenantId = await resolveEffectiveTenantId();
  const aiAvailable = aiTenantId ? await isAiAssistantAvailable(supabase, aiTenantId) : false;
  const [aiCustomers, aiDrafts] =
    aiAvailable && aiTenantId
      ? await Promise.all([
          getDunningCustomerOptions(supabase, aiTenantId),
          getAiDraftViews(supabase, aiTenantId, "dunning"),
        ])
      : [[], []];

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canDeleteDrafts = await hasAnyPermission(supabase, ["finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: false, invoices: true })
    : { customers: [] };

  return (
    <FinanceDunningClient
      items={items}
      regionalSettings={regionalSettings}
      canWrite={canWrite}
      canDeleteDrafts={canDeleteDrafts}
      createOptions={createOptions}
      aiAvailable={aiAvailable}
      aiCustomers={aiCustomers}
      aiDrafts={aiDrafts}
    />
  );
}
