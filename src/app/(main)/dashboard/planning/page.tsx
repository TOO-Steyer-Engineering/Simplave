import {
  DEFAULT_EINSATZ_L3_TAB,
  EINSATZ_L3_TABS,
  resolveContextTab,
  type EinsatzL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { hubEmbedSearchParams } from "@/lib/nav/hub-embed-search-params";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { EinsatzHubHeader } from "./EinsatzHubHeader";
import MyPlanningPage from "./my/page";
import PlanningCalendarPage from "./calendar/page";
import ManagerPage from "../manager/page";
import SelfServicePage from "../self-service/page";
import TimetrackingPage from "../self-service/timetracking/page";

async function renderEinsatzPanel(
  tab: EinsatzL3Tab,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const embedded = await hubEmbedSearchParams(searchParams);
  switch (tab) {
    case "my":
      return <MyPlanningPage searchParams={embedded} />;
    case "calendar":
      return <PlanningCalendarPage searchParams={embedded} />;
    case "manager":
      return <ManagerPage />;
    case "selfService":
      return <SelfServicePage />;
    case "timetracking":
      return <TimetrackingPage />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

/**
 * Einsatz L3: Inhalte eingebettet. Legacy-Routen bleiben (Meine Arbeit teilt
 * manager/self-service/timetracking) — bewusst keine Redirects.
 */
export default async function EinsatzModuleHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const tab = resolveContextTab(
    typeof sp.tab === "string" ? sp.tab : undefined,
    EINSATZ_L3_TABS,
    DEFAULT_EINSATZ_L3_TAB,
  );

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <EinsatzHubHeader />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderEinsatzPanel(tab, searchParams)}
      </div>
    </div>
  );
}
