import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { AccountsPayableClient } from "./AccountsPayableClient";
import { loadAccountsPayablePageData } from "./load-accounts-payable-page";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import type {
  AccountsPayableCreateProjectOption,
  AccountsPayableCreateVendorOption,
} from "@/components/finance/create/FinanceAccountsPayableCreateDialog";

export default async function AccountsPayableListPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    apOpen?: string;
    apDueSlice?: string;
    apAging?: string;
    vendorId?: string;
    projectId?: string;
    vendorInvoiceQ?: string;
    sort?: string;
    order?: string;
    legalEntityId?: string;
    asOf?: string;
    create?: string;
  }>;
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
    redirect(vertriebLegacySearchToHubHref("invoices", { ...params, richtung: "eingang" }));
  }
  const data = await loadAccountsPayablePageData(params, tenantId);
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  let vendors: AccountsPayableCreateVendorOption[] = [];
  let projects: AccountsPayableCreateProjectOption[] = [];
  if (canWrite) {
    const [{ data: vendorRows }, { data: projectRows }] = await Promise.all([
      supabase
        .schema("finance")
        .from("vendors")
        .select("id, name, vendor_number")
        .eq("tenant_id", tenantId)
        .eq("status", "active")
        .order("name", { ascending: true })
        .limit(500),
      supabase
        .from("projects")
        .select("id, code, name")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("name", { ascending: true })
        .limit(500),
    ]);
    vendors = (vendorRows ?? []) as AccountsPayableCreateVendorOption[];
    projects = (projectRows ?? []) as AccountsPayableCreateProjectOption[];
  }

  return (
    <AccountsPayableClient
      data={data}
      canWrite={canWrite}
      vendors={vendors}
      projects={projects}
      openCreate={canWrite && params.create === "1"}
    />
  );
}
