import { redirect } from "next/navigation";
import { CrmDashboardPanel } from "@/app/(main)/dashboard/crm/CrmDashboardPanel";
import { CrmLeadsPanel } from "@/app/(main)/dashboard/crm/CrmLeadsPanel";
import { CrmOpportunitiesPanel } from "@/app/(main)/dashboard/crm/CrmOpportunitiesPanel";
import { CrmPipelinePanel } from "@/app/(main)/dashboard/crm/CrmPipelinePanel";
import { AuftragDashboardPanel } from "./AuftragDashboardPanel";
import { hubEmbedSearchParams } from "@/lib/nav/hub-embed-search-params";
import {
  parseInvoiceDirection,
  resolveContextTab,
  type VertriebL3Tab,
  vertriebDefaultTab,
  vertriebVisibleTabs,
} from "@/lib/nav/module-hub-tabs";
import { getMainAccessContext } from "@/lib/server/main-access";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import CreditNotesPage from "../finance-core-credit-notes/page";
import DeliveryNotesPage from "../finance-core-delivery-notes/page";
import DunningPage from "../finance-core-dunning/page";
import InvoicesPage from "../finance-core-invoices/page";
import OffersPage from "../finance-core-offers/page";
import OrdersPage from "../finance-core-orders/page";
import OpenItemsPage from "../open-items/page";
import AccountsPayablePage from "../finance-core-accounts-payable/page";
import PurchaseOrdersPage from "../finance-core-purchase-orders/page";
import { InvoiceDirectionSwitch } from "@/components/finance/invoices/InvoiceDirectionSwitch";
import { InvoicesAllPanel } from "./InvoicesAllPanel";
import { VertriebHubHeader } from "./VertriebHubHeader";

async function renderVertriebPanel(
  tab: VertriebL3Tab,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const embedded = hubEmbedSearchParams(searchParams);
  switch (tab) {
    case "akquiseDashboard":
      return <CrmDashboardPanel />;
    case "pipeline":
      return <CrmPipelinePanel />;
    case "leads":
      return <CrmLeadsPanel />;
    case "opportunities":
      return <CrmOpportunitiesPanel />;
    case "auftragDashboard":
      return <AuftragDashboardPanel />;
    case "offers":
      return (
        <OffersPage
          embeddedInHub
          searchParams={embedded as Promise<{ ok?: string; create?: string }>}
        />
      );
    case "orders":
      return <OrdersPage embeddedInHub searchParams={embedded as never} />;
    case "deliveryNotes":
      return <DeliveryNotesPage embeddedInHub />;
    case "invoices": {
      // Rechnungen Ausgang/Eingang/Alle (Eingang = Lieferantenrechnungen, früher Finanzen).
      const direction = parseInvoiceDirection((await searchParams).richtung);
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="shrink-0 px-1 pt-1">
            <InvoiceDirectionSwitch />
          </div>
          {direction === "eingang" ? (
            <AccountsPayablePage embeddedInHub searchParams={embedded as never} />
          ) : direction === "alle" ? (
            <InvoicesAllPanel />
          ) : (
            <InvoicesPage embeddedInHub searchParams={embedded as never} />
          )}
        </div>
      );
    }
    case "purchaseOrders":
      return <PurchaseOrdersPage embeddedInHub searchParams={embedded as never} />;
    case "creditNotes":
      return <CreditNotesPage embeddedInHub searchParams={embedded as never} />;
    case "dunning":
      return <DunningPage embeddedInHub />;
    case "openItems":
      return <OpenItemsPage embeddedInHub searchParams={embedded as never} />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export default async function VertriebModuleHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, roles } = ctx;
  const access = await getMainAccessContext(supabase, roles);
  const canSeeCrm = access.canCrm;
  const canFinance = access.canFinance;
  if (!canSeeCrm && !canFinance) redirect("/dashboard?error=forbidden");

  const visible = vertriebVisibleTabs(canSeeCrm, canFinance);
  const fallback = vertriebDefaultTab(canSeeCrm, canFinance);
  const sp = await searchParams;
  const tab = resolveContextTab(
    typeof sp.tab === "string" ? sp.tab : undefined,
    visible,
    fallback,
  );

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <VertriebHubHeader tabs={visible} defaultTab={fallback} />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderVertriebPanel(tab, searchParams)}
      </div>
    </div>
  );
}
