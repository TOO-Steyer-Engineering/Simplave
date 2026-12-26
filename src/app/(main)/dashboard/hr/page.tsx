import {
  DEFAULT_PERSONAL_L3_TAB,
  PERSONAL_L3_TABS,
  resolveContextTab,
  type PersonalL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { hubEmbedSearchParams } from "@/lib/nav/hub-embed-search-params";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { HrOverviewPanel } from "./HrOverviewPanel";
import { PersonalHubHeader } from "./PersonalHubHeader";
import EmployeesPage from "./hr-core-employees/page";
import PayrollTabPage from "./hr-core-payroll/[tab]/page";

const PAYROLL_SEGMENT: Record<Exclude<PersonalL3Tab, "overview" | "employees">, string> = {
  periods: "periods",
  data: "monthly-data",
  allowances: "allowances",
  export: "export",
};

async function renderPersonalPanel(
  tab: PersonalL3Tab,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const embedded = hubEmbedSearchParams(searchParams);
  switch (tab) {
    case "overview":
      return <HrOverviewPanel />;
    case "employees":
      return <EmployeesPage embeddedInHub searchParams={await embedded} />;
    case "periods":
    case "data":
    case "allowances":
    case "export":
      return (
        <PayrollTabPage
          embeddedInHub
          params={Promise.resolve({ tab: PAYROLL_SEGMENT[tab] })}
          searchParams={embedded}
        />
      );
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export default async function PersonalModuleHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const tab = resolveContextTab(
    typeof sp.tab === "string" ? sp.tab : undefined,
    PERSONAL_L3_TABS,
    DEFAULT_PERSONAL_L3_TAB,
  );

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <PersonalHubHeader />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderPersonalPanel(tab, searchParams)}
      </div>
    </div>
  );
}
