import { createClient } from "@/lib/database/server";
import {
  DEFAULT_PARTNER_L3_TAB,
  partnerVisibleTabs,
  resolveContextTab,
  type PartnerL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { FinanceContactsListPanel } from "../contacts/FinanceContactsListPanel";
import { FinanceCustomersListPanel } from "../customers/FinanceCustomersListPanel";
import { FinanceVendorsListPanel } from "../finance-core-vendors/FinanceVendorsListPanel";
import { PartnerHubHeader } from "./PartnerHubHeader";
import { PartnersOverviewPanel } from "./PartnersOverviewPanel";
import { ProjectMembersListPanel } from "./ProjectMembersListPanel";

type PartnerHubSearchParams = {
  tab?: string;
  ok?: string;
  error?: string;
  project?: string;
  role?: string;
  filter_employee?: string;
  filter_note?: string;
  sort?: string;
  order?: string;
  customerId?: string;
  vendorId?: string;
  contactId?: string;
  partyType?: string;
  employeeId?: string;
  /** Legacy — resolved to employeeId in ProjectMembersListPanel. */
  memberId?: string;
  detailTab?: string;
};

async function renderPartnerPanel(
  tab: PartnerL3Tab,
  searchParams: Promise<PartnerHubSearchParams>,
) {
  switch (tab) {
    case "uebersicht":
      return <PartnersOverviewPanel />;
    case "customers":
      return <FinanceCustomersListPanel searchParams={searchParams} />;
    case "vendors":
      return <FinanceVendorsListPanel searchParams={searchParams} />;
    case "contacts":
      return <FinanceContactsListPanel searchParams={searchParams} />;
    case "members":
      return <ProjectMembersListPanel searchParams={searchParams} />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export default async function PartnerModuleHubPage({
  searchParams,
}: {
  searchParams: Promise<PartnerHubSearchParams>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const canProjectsRead = await hasAnyPermission(supabase, [
    "projects.read",
    "projects.write",
    "projects.manage",
  ]);
  const tabs = partnerVisibleTabs(canProjectsRead);
  const tab = resolveContextTab(sp.tab, tabs, DEFAULT_PARTNER_L3_TAB);

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <PartnerHubHeader tabs={tabs} />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderPartnerPanel(tab, searchParams)}
      </div>
    </div>
  );
}
