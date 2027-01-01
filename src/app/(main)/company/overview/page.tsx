import {
  ADMIN_L3_TABS,
  DEFAULT_ADMIN_L3_TAB,
  resolveAdminSection,
  resolveContextTab,
  type AdminL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { hubEmbedSearchParams } from "@/lib/nav/hub-embed-search-params";
import {
  MODULE_HUB_PAGE_FRAME_CLASS,
  MODULE_HUB_PAGE_PANEL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { AdminHubHeader } from "../AdminHubHeader";
import SettingsLocalePage from "@/app/(main)/settings/app/locale/page";
import SettingsDesignPage from "@/app/(main)/settings/app/design/page";
import SettingsNotificationsPage from "@/app/(main)/settings/app/notifications/page";
import SettingsSecurityPage from "@/app/(main)/settings/app/security/page";
import DocumentsModuleSettingsPage from "@/app/(main)/settings/modules/documents/page";
import ClaudeSettingsPage from "@/app/(main)/settings/integrations/claude/page";
import CompanyProfilePage from "../profile/page";
import CompanyLocationsPage from "../locations/page";
import CompanyLegalEntitiesPage from "../legal-entities/page";
import CompanyBankingPage from "../banking/page";
import CompanyBrandingPage from "../branding/page";
import FinanceSequencesPage from "@/app/(main)/settings/modules/finance/sequences/page";
import ProjectsSequencesPage from "@/app/(main)/settings/modules/projects/sequences/page";
import HrSequencesPage from "@/app/(main)/settings/modules/hr/sequences/page";
import AccessPage from "@/app/(main)/settings/access/page";

async function renderAdminPanel(
  tab: AdminL3Tab,
  section: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const embedded = hubEmbedSearchParams(searchParams);

  switch (tab) {
    case "allgemein":
      switch (section) {
        case "design":
          return <SettingsDesignPage />;
        case "notifications":
          return <SettingsNotificationsPage />;
        case "security":
          return <SettingsSecurityPage searchParams={embedded as never} />;
        case "documents":
          return <DocumentsModuleSettingsPage />;
        case "claude":
          return <ClaudeSettingsPage />;
        case "locale":
        default:
          return <SettingsLocalePage />;
      }
    case "unternehmen":
      switch (section) {
        case "locations":
          return <CompanyLocationsPage />;
        case "legalEntities":
          return <CompanyLegalEntitiesPage />;
        case "banking":
          return <CompanyBankingPage />;
        case "branding":
          return <CompanyBrandingPage />;
        case "profile":
        default:
          return <CompanyProfilePage />;
      }
    case "nummernkreise":
      switch (section) {
        case "projects":
          return <ProjectsSequencesPage searchParams={embedded as never} />;
        case "hr":
          return <HrSequencesPage searchParams={embedded as never} />;
        case "finance":
        default:
          return <FinanceSequencesPage searchParams={embedded as never} />;
      }
    case "zugriff":
      return <AccessPage searchParams={embedded as never} />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

/** Unternehmen Admin L3: Cluster-Inhalte direkt im Hub (NativeSelect-Unterseiten). */
export default async function CompanyAdminHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const tab = resolveContextTab(
    typeof sp.tab === "string" ? sp.tab : undefined,
    ADMIN_L3_TABS,
    DEFAULT_ADMIN_L3_TAB,
  );
  const section = resolveAdminSection(
    tab,
    typeof sp.section === "string" ? sp.section : undefined,
  );

  return (
    <div className={MODULE_HUB_PAGE_FRAME_CLASS}>
      <AdminHubHeader />
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
        {await renderAdminPanel(tab, section, searchParams)}
      </div>
    </div>
  );
}
