import { redirect } from "next/navigation";

import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { loadPurchaseOrderCreateOptions, loadPurchaseOrderRows } from "@/lib/finance/purchase-orders.server";
import { PurchaseOrdersClient } from "./PurchaseOrdersClient";

/** Einkauf: Bestellungen an Lieferanten (im Finanzen-Hub, Reiter „Bestellungen“). */
export default async function PurchaseOrdersPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{ create?: string; vendor_id?: string }>;
  embeddedInHub?: boolean;
}) {
  const params = await searchParams;
  if (!embeddedInHub) redirect(vertriebLegacySearchToHubHref("purchaseOrders", params));
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const [rows, options] = await Promise.all([
    loadPurchaseOrderRows(supabase),
    canWrite ? loadPurchaseOrderCreateOptions(supabase) : Promise.resolve({ vendors: [], projects: [] }),
  ]);

  return (
    <PurchaseOrdersClient
      rows={rows}
      canWrite={canWrite}
      vendors={options.vendors}
      projects={options.projects}
      openCreate={canWrite && params.create === "1"}
    />
  );
}
