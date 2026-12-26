import {
  DEFAULT_LAGER_L3_TAB,
  LAGER_L3_TABS,
  resolveContextTab,
  resolveLagerAssetsSection,
  type LagerL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { hubEmbedSearchParams } from "@/lib/nav/hub-embed-search-params";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { InventoryOverviewPanel } from "./InventoryOverviewPanel";
import { LagerHubHeader } from "./LagerHubHeader";
import ArticlesPage from "./articles/page";
import AssetsPage from "./assets/page";
import StockPage from "./stock/page";
import MovementsPage from "./movements/page";
import TransfersPage from "./transfers/page";
import ReservationsPage from "./reservations/page";
import CountsPage from "./counts/page";

async function renderLagerPanel(
  tab: LagerL3Tab,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const sp = await searchParams;
  switch (tab) {
    case "overview":
      return <InventoryOverviewPanel />;
    case "articles":
      return <ArticlesPage embeddedInHub />;
    case "assets": {
      // Hub `?tab=assets&section=` → Assets-Innen-`?tab=` (Inventar/Ausgaben/…).
      const section = resolveLagerAssetsSection(
        typeof sp.section === "string" ? sp.section : undefined,
      );
      return (
        <AssetsPage
          embeddedInHub
          searchParams={hubEmbedSearchParams(searchParams, { tab: section }) as never}
        />
      );
    }
    case "stock":
      return (
        <StockPage
          embeddedInHub
          searchParams={hubEmbedSearchParams(searchParams) as never}
        />
      );
    case "movements":
      return <MovementsPage embeddedInHub />;
    case "transfers":
      return <TransfersPage embeddedInHub />;
    case "reservations":
      return <ReservationsPage embeddedInHub />;
    case "counts":
      return <CountsPage embeddedInHub />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export default async function LagerModuleHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const tab = resolveContextTab(
    typeof sp.tab === "string" ? sp.tab : undefined,
    LAGER_L3_TABS,
    DEFAULT_LAGER_L3_TAB,
  );

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <LagerHubHeader />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderLagerPanel(tab, searchParams)}
      </div>
    </div>
  );
}
