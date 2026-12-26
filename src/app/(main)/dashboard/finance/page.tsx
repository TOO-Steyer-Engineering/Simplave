import { redirect } from "next/navigation";
import {
  DEFAULT_FINANZEN_L3_TAB,
  vertriebLegacySearchToHubHref,
  FINANZEN_L3_TABS,
  resolveContextTab,
  type FinanzenL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { hubEmbedSearchParams } from "@/lib/nav/hub-embed-search-params";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { FinanceOverviewPanel } from "./FinanceOverviewPanel";
import { FinanzenHubHeader } from "./FinanzenHubHeader";
import SteeringPage from "./steering/page";
import PlanBudgetPage from "./plan-budget/page";
import PaymentsPage from "./payments/page";
import FinanceDatevExportPage from "./datev-export/page";

async function renderFinanzenPanel(
  tab: FinanzenL3Tab,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const embedded = hubEmbedSearchParams(searchParams);
  switch (tab) {
    case "overview":
      return <FinanceOverviewPanel />;
    case "steering":
      return <SteeringPage embeddedInHub searchParams={embedded as never} />;
    case "planBudget":
      return <PlanBudgetPage embeddedInHub searchParams={embedded as never} />;
    case "payments":
      return <PaymentsPage embeddedInHub searchParams={embedded as never} />;
    case "datevExport":
      return <FinanceDatevExportPage embeddedInHub />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

/** Finanzen L3: Steuerung/Listen direkt im Hub. */
export default async function FinanzenModuleHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  // Eingangsrechnungen und Bestellungen sind in den Vertrieb gezogen (Rechnungen Aus/Ein).
  if (sp.tab === "accountsPayable") redirect(vertriebLegacySearchToHubHref("invoices", { ...sp, richtung: "eingang" }));
  if (sp.tab === "purchaseOrders") redirect(vertriebLegacySearchToHubHref("purchaseOrders", sp));
  const tab = resolveContextTab(
    typeof sp.tab === "string" ? sp.tab : undefined,
    FINANZEN_L3_TABS,
    DEFAULT_FINANZEN_L3_TAB,
  );

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <FinanzenHubHeader />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderFinanzenPanel(tab, searchParams)}
      </div>
    </div>
  );
}
