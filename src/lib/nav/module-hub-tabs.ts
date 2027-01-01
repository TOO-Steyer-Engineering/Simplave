import { resolveContextTab } from "@/lib/nav/arni-menu-ia";
import { Routes } from "@/lib/routes";

export { resolveContextTab };

/** Shared helper for module hubs (CRM, Partner, …) — Task 7/8. */
export function moduleHubCanonicalHref(root: string, tab: string): string {
  return moduleHubHref(root, tab);
}

/** Hub-URL inklusive Flash-Query (`ok`, `error`, `create`, …). */
export function moduleHubHref(
  root: string,
  tab: string,
  extra?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  params.set("tab", tab);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (!value) continue;
      if (key === "tab") continue;
      params.set(key, value);
    }
  }
  return `${root}?${params.toString()}`;
}

/** Legacy Blatt-URL Query → Hub, `tab`/`section` des Blattes werden verworfen. */
export function moduleLegacySearchToHubHref(
  root: string,
  tab: string,
  params: Record<string, string | string[] | undefined>,
): string {
  const extra: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    if (key === "tab" || key === "section") continue;
    if (typeof value === "string" && value) extra[key] = value;
  }
  return moduleHubHref(root, tab, extra);
}

/* ------------------------------------------------------------------ */
/* CRM (Task 7)                                                        */
/* ------------------------------------------------------------------ */

export const CRM_L3_TABS = [
  "overview",
  "pipeline",
  "leads",
  "opportunities",
  "customers",
] as const;
export type CrmL3Tab = (typeof CRM_L3_TABS)[number];
export const DEFAULT_CRM_L3_TAB: CrmL3Tab = "overview";

export function crmCanonicalHref(tab: CrmL3Tab): string {
  return moduleHubCanonicalHref(Routes.crm.root, tab);
}

/* ------------------------------------------------------------------ */
/* Partner                                                             */
/* ------------------------------------------------------------------ */

export const PARTNER_L3_TABS = [
  "uebersicht",
  "customers",
  "vendors",
  "contacts",
  "members",
] as const;
export type PartnerL3Tab = (typeof PARTNER_L3_TABS)[number];
export const DEFAULT_PARTNER_L3_TAB: PartnerL3Tab = "uebersicht";

export function partnerCanonicalHref(tab: PartnerL3Tab): string {
  return moduleHubCanonicalHref(Routes.finance.partners, tab);
}

/** Legacy list routes for Partner L3 (detail routes stay). */
export const PARTNER_L3_LEGACY_ROUTES: Record<PartnerL3Tab, string> = {
  uebersicht: Routes.finance.partners,
  customers: Routes.finance.customers,
  vendors: Routes.finance.vendors,
  contacts: Routes.finance.contacts,
  members: Routes.projects.members,
};

export function partnerVisibleTabs(canProjectsRead: boolean): readonly PartnerL3Tab[] {
  if (canProjectsRead) return PARTNER_L3_TABS;
  return PARTNER_L3_TABS.filter((tab) => tab !== "members");
}

/* ------------------------------------------------------------------ */
/* Vertrieb — leaf keys aligned with FINANCE_NAV_AUFTRAG_ORDER         */
/* ------------------------------------------------------------------ */

export const VERTRIEB_L3_TABS = [
  "akquiseDashboard",
  "pipeline",
  "leads",
  "opportunities",
  "auftragDashboard",
  "offers",
  "orders",
  "deliveryNotes",
  "invoices",
  "purchaseOrders",
  "creditNotes",
  "dunning",
  "openItems",
] as const;
export type VertriebL3Tab = (typeof VERTRIEB_L3_TABS)[number];
export const DEFAULT_VERTRIEB_L3_TAB: VertriebL3Tab = "offers";

/** Shell-Chrome: CRM-Cluster als NativeSelect „Akquise“. */
export const VERTRIEB_AKQUISE_TABS = [
  "akquiseDashboard",
  "pipeline",
  "leads",
  "opportunities",
] as const;
export type VertriebAkquiseTab = (typeof VERTRIEB_AKQUISE_TABS)[number];

/** Shell-Chrome: Beleg-Cluster als NativeSelect „Auftrag“ (ohne Leaf-Tabs). */
export const VERTRIEB_AUFTRAG_CLUSTER_TABS = [
  "auftragDashboard",
  "offers",
  "orders",
  "invoices",
  "purchaseOrders",
] as const;
export type VertriebAuftragClusterTab = (typeof VERTRIEB_AUFTRAG_CLUSTER_TABS)[number];

/** Shell-Chrome: bleiben flache ContextTabs. */
export const VERTRIEB_LEAF_TABS = [
  "deliveryNotes",
  "creditNotes",
  "dunning",
  "openItems",
] as const;
export type VertriebLeafTab = (typeof VERTRIEB_LEAF_TABS)[number];

export type VertriebChromeClusterId = "akquise" | "auftrag";

export function vertriebClusterForTab(tab: VertriebL3Tab): VertriebChromeClusterId | null {
  if ((VERTRIEB_AKQUISE_TABS as readonly string[]).includes(tab)) return "akquise";
  if ((VERTRIEB_AUFTRAG_CLUSTER_TABS as readonly string[]).includes(tab)) return "auftrag";
  return null;
}

function filterVisibleVertriebTabs<T extends VertriebL3Tab>(
  allowed: readonly T[],
  visible: readonly VertriebL3Tab[],
): T[] {
  const set = new Set(visible);
  return allowed.filter((tab) => set.has(tab));
}

export function vertriebChromeAkquiseTabs(visible: readonly VertriebL3Tab[]): VertriebAkquiseTab[] {
  return filterVisibleVertriebTabs(VERTRIEB_AKQUISE_TABS, visible);
}

export function vertriebChromeAuftragTabs(
  visible: readonly VertriebL3Tab[],
): VertriebAuftragClusterTab[] {
  return filterVisibleVertriebTabs(VERTRIEB_AUFTRAG_CLUSTER_TABS, visible);
}

export function vertriebChromeLeafTabs(visible: readonly VertriebL3Tab[]): VertriebLeafTab[] {
  return filterVisibleVertriebTabs(VERTRIEB_LEAF_TABS, visible);
}

export function vertriebCanonicalHref(tab: VertriebL3Tab): string {
  return vertriebHubHref(tab);
}

export function vertriebHubHref(
  tab: VertriebL3Tab,
  extra?: Record<string, string | undefined>,
): string {
  return moduleHubHref(Routes.finance.sales, tab, extra);
}

/** Rechnungen im Vertrieb: Richtung Ausgang (Standard), Eingang oder Alle. */
export type InvoiceDirection = "ausgang" | "eingang" | "alle";

export function parseInvoiceDirection(raw: string | string[] | undefined): InvoiceDirection {
  return raw === "eingang" || raw === "alle" ? raw : "ausgang";
}

/** Eingangsrechnungen (früher Finanzen → Verbindlichkeiten) liegen unter Vertrieb → Rechnungen. */
export function incomingInvoicesHubHref(extra?: Record<string, string | undefined>): string {
  return vertriebHubHref("invoices", { richtung: "eingang", ...extra });
}

export function purchaseOrdersHubHref(extra?: Record<string, string | undefined>): string {
  return vertriebHubHref("purchaseOrders", extra);
}

export function vertriebLegacySearchToHubHref(
  tab: VertriebL3Tab,
  params: Record<string, string | string[] | undefined>,
): string {
  return moduleLegacySearchToHubHref(Routes.finance.sales, tab, params);
}

export function crmHubRedirectHref(tab: string | null | undefined): string {
  if (tab === "leads") return vertriebCanonicalHref("leads");
  if (tab === "opportunities") return vertriebCanonicalHref("opportunities");
  if (tab === "customers") return partnerCanonicalHref("customers");
  if (tab === "pipeline") return vertriebCanonicalHref("pipeline");
  return vertriebCanonicalHref("akquiseDashboard");
}

export const VERTRIEB_L3_LEGACY_ROUTES: Record<VertriebL3Tab, string> = {
  akquiseDashboard: Routes.crm.dashboard,
  pipeline: Routes.crm.pipeline,
  leads: Routes.crm.leads,
  opportunities: Routes.crm.opportunities,
  auftragDashboard: Routes.finance.sales,
  offers: Routes.finance.offers,
  orders: Routes.finance.orders,
  deliveryNotes: Routes.finance.deliveryNotes,
  invoices: Routes.finance.invoicesCore,
  purchaseOrders: Routes.finance.purchaseOrders,
  creditNotes: Routes.finance.creditNotes,
  dunning: Routes.finance.dunning,
  openItems: Routes.finance.openItems,
};

function isVertriebCrmTab(tab: VertriebL3Tab): boolean {
  return (
    tab === "akquiseDashboard" ||
    tab === "pipeline" ||
    tab === "leads" ||
    tab === "opportunities"
  );
}

function isVertriebAuftragTab(tab: VertriebL3Tab): boolean {
  return (
    tab === "auftragDashboard" ||
    tab === "offers" ||
    tab === "orders" ||
    tab === "deliveryNotes" ||
    tab === "invoices" ||
    tab === "purchaseOrders" ||
    tab === "creditNotes" ||
    tab === "dunning" ||
    tab === "openItems"
  );
}

export function vertriebVisibleTabs(canSeeCrm: boolean, canFinance: boolean): VertriebL3Tab[] {
  return VERTRIEB_L3_TABS.filter((tab) => {
    if (isVertriebCrmTab(tab)) return canSeeCrm;
    if (isVertriebAuftragTab(tab)) return canFinance;
    return false;
  });
}

export function vertriebDefaultTab(canSeeCrm: boolean, canFinance = true): VertriebL3Tab {
  if (canSeeCrm) return "akquiseDashboard";
  if (canFinance) return "auftragDashboard";
  return DEFAULT_VERTRIEB_L3_TAB;
}

/* ------------------------------------------------------------------ */
/* Finanzen — STEUERUNG_ORDER (+ overview for root KPI)                */
/* ------------------------------------------------------------------ */

export const FINANZEN_L3_TABS = [
  "overview",
  "steering",
  "planBudget",
  "payments",
  "datevExport",
] as const;
export type FinanzenL3Tab = (typeof FINANZEN_L3_TABS)[number];
export const DEFAULT_FINANZEN_L3_TAB: FinanzenL3Tab = "overview";

export function finanzenCanonicalHref(tab: FinanzenL3Tab): string {
  return finanzenHubHref(tab);
}

export function finanzenHubHref(
  tab: FinanzenL3Tab,
  extra?: Record<string, string | undefined>,
): string {
  return moduleHubHref(Routes.finance.root, tab, extra);
}

export function finanzenLegacySearchToHubHref(
  tab: FinanzenL3Tab,
  params: Record<string, string | string[] | undefined>,
): string {
  return moduleLegacySearchToHubHref(Routes.finance.root, tab, params);
}

export const FINANZEN_L3_LEGACY_ROUTES: Record<FinanzenL3Tab, string> = {
  overview: Routes.finance.root,
  steering: Routes.finance.steering,
  planBudget: Routes.finance.planBudget,
  payments: Routes.finance.payments,
  datevExport: Routes.finance.datevExport,
};

/* ------------------------------------------------------------------ */
/* Lager                                                               */
/* ------------------------------------------------------------------ */

/** `overview` = bestehende Inventory-KPI am Hub-Root (zusätzlich zu Blatt-Tabs). */
export const LAGER_L3_TABS = [
  "overview",
  "articles",
  "assets",
  "stock",
  "movements",
  "transfers",
  "reservations",
  "counts",
] as const;
export type LagerL3Tab = (typeof LAGER_L3_TABS)[number];
export const DEFAULT_LAGER_L3_TAB: LagerL3Tab = "overview";

export function lagerCanonicalHref(tab: LagerL3Tab): string {
  return lagerHubHref(tab);
}

/** Lager-Hub URL inklusive Flash-Query (`ok`, `error`, …). */
export function lagerHubHref(
  tab: LagerL3Tab,
  extra?: Record<string, string | undefined>,
): string {
  return moduleHubHref(Routes.inventory.root, tab, extra);
}

/** Legacy Blatt-URL Query → Hub, `tab`/`section` des Blattes werden verworfen. */
export function lagerLegacySearchToHubHref(
  tab: LagerL3Tab,
  params: Record<string, string | string[] | undefined>,
): string {
  return moduleLegacySearchToHubHref(Routes.inventory.root, tab, params);
}

export const LAGER_L3_LEGACY_ROUTES: Record<LagerL3Tab, string> = {
  overview: Routes.inventory.root,
  articles: Routes.inventory.articles,
  assets: Routes.inventory.assets,
  stock: Routes.inventory.stock,
  movements: Routes.inventory.movements,
  transfers: Routes.inventory.transfers,
  reservations: Routes.inventory.reservations,
  counts: Routes.inventory.counts,
};

/** Shell-Chrome: Firmenausstattung als NativeSelect (L4 unter Hub-tab=assets). */
export const LAGER_ASSETS_SECTIONS = [
  "assets",
  "assign",
  "categories",
  "clothing",
] as const;
export type LagerAssetsSection = (typeof LAGER_ASSETS_SECTIONS)[number];
export const DEFAULT_LAGER_ASSETS_SECTION: LagerAssetsSection = "assets";

export const LAGER_ASSETS_SECTION_LABEL_KEYS: Record<LagerAssetsSection, string> = {
  assets: "dashboard.personnel.hrCore.assets.inventory",
  assign: "dashboard.personnel.hrCore.assets.assignments",
  categories: "dashboard.personnel.hrCore.assets.categories",
  clothing: "dashboard.personnel.hrCore.assets.clothingSizes",
};

/** Shell-Chrome: flache ContextTabs neben dem Firmenausstattung-Select. */
export const LAGER_LEAF_TABS = [
  "overview",
  "articles",
  "stock",
  "movements",
  "transfers",
  "reservations",
  "counts",
] as const;
export type LagerLeafTab = (typeof LAGER_LEAF_TABS)[number];

export function resolveLagerAssetsSection(
  raw: string | null | undefined,
): LagerAssetsSection {
  if (raw && (LAGER_ASSETS_SECTIONS as readonly string[]).includes(raw)) {
    return raw as LagerAssetsSection;
  }
  return DEFAULT_LAGER_ASSETS_SECTION;
}

/** Canonical Lager-Hub URL for Firmenausstattung (keeps L3 tab chrome). */
export function lagerAssetsHubHref(
  section: LagerAssetsSection = DEFAULT_LAGER_ASSETS_SECTION,
  extra?: Record<string, string | undefined>,
): string {
  return lagerHubHref("assets", {
    section: section === DEFAULT_LAGER_ASSETS_SECTION ? undefined : section,
    ...extra,
  });
}

/** Legacy `/inventory/assets?tab=` (inner section) → Hub `?tab=assets&section=`. */
export function lagerAssetsLegacySearchToHubHref(
  params: Record<string, string | string[] | undefined>,
): string {
  const pick = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };
  const extra: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    if (key === "tab" || key === "section") continue;
    if (typeof value === "string" && value) extra[key] = value;
  }
  return lagerAssetsHubHref(resolveLagerAssetsSection(pick("tab")), extra);
}

export function lagerChromeLeafTabs(visible: readonly LagerL3Tab[]): LagerLeafTab[] {
  const set = new Set(visible);
  return LAGER_LEAF_TABS.filter((tab) => set.has(tab));
}

/* ------------------------------------------------------------------ */
/* Personal — employees + payroll group (HR_PAYROLL_NAV_ORDER keys)    */
/* ------------------------------------------------------------------ */

/** `overview` = bestehende HR-KPI am Hub-Root; danach employees + Payroll-Nav. */
export const PERSONAL_L3_TABS = [
  "overview",
  "employees",
  "periods",
  "data",
  "allowances",
  "export",
] as const;
export type PersonalL3Tab = (typeof PERSONAL_L3_TABS)[number];
export const DEFAULT_PERSONAL_L3_TAB: PersonalL3Tab = "overview";

export function personalCanonicalHref(tab: PersonalL3Tab): string {
  return personalHubHref(tab);
}

export function personalHubHref(
  tab: PersonalL3Tab,
  extra?: Record<string, string | undefined>,
): string {
  return moduleHubHref(Routes.hr.root, tab, extra);
}

export function personalLegacySearchToHubHref(
  tab: PersonalL3Tab,
  params: Record<string, string | string[] | undefined>,
): string {
  return moduleLegacySearchToHubHref(Routes.hr.root, tab, params);
}

export const PERSONAL_L3_LEGACY_ROUTES: Record<PersonalL3Tab, string> = {
  overview: Routes.hr.root,
  employees: Routes.hr.employees,
  periods: Routes.hr.payrollPeriods,
  data: Routes.hr.payrollMonthlyData,
  allowances: Routes.hr.payrollAllowances,
  export: Routes.hr.payrollExport,
};

/* ------------------------------------------------------------------ */
/* Einsatz                                                             */
/* ------------------------------------------------------------------ */

export const EINSATZ_L3_TABS = [
  "my",
  "calendar",
  "manager",
  "selfService",
  "timetracking",
] as const;
export type EinsatzL3Tab = (typeof EINSATZ_L3_TABS)[number];
export const DEFAULT_EINSATZ_L3_TAB: EinsatzL3Tab = "calendar";

export function einsatzCanonicalHref(tab: EinsatzL3Tab): string {
  return moduleHubCanonicalHref(Routes.planning.root, tab);
}

export const EINSATZ_L3_LEGACY_ROUTES: Record<EinsatzL3Tab, string> = {
  my: Routes.planning.my,
  calendar: Routes.planning.calendar,
  manager: Routes.manager,
  selfService: Routes.selfService.root,
  timetracking: Routes.selfService.timetracking,
};

/* ------------------------------------------------------------------ */
/* Unternehmen Admin — Settings/Company-Cluster (Task 9)               */
/* ------------------------------------------------------------------ */

export const ADMIN_L3_TABS = [
  "allgemein",
  "unternehmen",
  "nummernkreise",
  "zugriff",
] as const;
export type AdminL3Tab = (typeof ADMIN_L3_TABS)[number];
export const DEFAULT_ADMIN_L3_TAB: AdminL3Tab = "allgemein";

export function adminCanonicalHref(tab: AdminL3Tab): string {
  return moduleHubCanonicalHref(Routes.company.overview, tab);
}

/** First leaf of each Settings/Company cluster — placeholders until embeds land. */
export const ADMIN_L3_LEGACY_ROUTES: Record<AdminL3Tab, string> = {
  allgemein: Routes.settings.app.locale,
  unternehmen: Routes.company.profile,
  nummernkreise: Routes.settings.modules.finance.sequences,
  zugriff: Routes.settings.access,
};

/** Untertabs von Admin → Allgemein (Settings-App-Cluster inkl. Dokumente). */
export const ADMIN_ALLGEMEIN_SECTIONS = [
  "locale",
  "design",
  "notifications",
  "security",
  "documents",
  "claude",
] as const;
export type AdminAllgemeinSection = (typeof ADMIN_ALLGEMEIN_SECTIONS)[number];
export const DEFAULT_ADMIN_ALLGEMEIN_SECTION: AdminAllgemeinSection = "locale";

export const ADMIN_ALLGEMEIN_SECTION_ROUTES: Record<AdminAllgemeinSection, string> = {
  locale: Routes.settings.app.locale,
  design: Routes.settings.app.design,
  notifications: Routes.settings.app.notifications,
  security: Routes.settings.app.security,
  documents: Routes.settings.modules.documents,
  claude: Routes.settings.integrations.claude,
};

export const ADMIN_ALLGEMEIN_SECTION_LABEL_KEYS: Record<AdminAllgemeinSection, string> = {
  locale: "nav.appLocaleAndFormats",
  design: "nav.appDesign",
  notifications: "nav.notifications",
  security: "security.navLabel",
  documents: "nav.documentsPlatform",
  claude: "mcp.settings.navTitle",
};

/** Unterseiten Admin → Unternehmen. */
export const ADMIN_UNTERNEHMEN_SECTIONS = [
  "profile",
  "locations",
  "legalEntities",
  "banking",
  "taxes",
  "branding",
] as const;
export type AdminUnternehmenSection = (typeof ADMIN_UNTERNEHMEN_SECTIONS)[number];
export const DEFAULT_ADMIN_UNTERNEHMEN_SECTION: AdminUnternehmenSection = "profile";

export const ADMIN_UNTERNEHMEN_SECTION_ROUTES: Record<AdminUnternehmenSection, string> = {
  profile: Routes.company.profile,
  locations: Routes.company.locations,
  legalEntities: Routes.company.legalEntities,
  banking: Routes.company.banking,
  taxes: Routes.settings.modules.finance.taxes,
  branding: Routes.company.branding,
};

export const ADMIN_UNTERNEHMEN_SECTION_LABEL_KEYS: Record<AdminUnternehmenSection, string> = {
  profile: "nav.companyProfile",
  locations: "nav.companyAddressesAndLocations",
  legalEntities: "nav.companyLegalEntities",
  banking: "nav.companyBankAccounts",
  taxes: "settings.taxes.nav",
  branding: "nav.branding",
};

/** Unterseiten Admin → Nummernkreise. */
export const ADMIN_NUMMERNKREISE_SECTIONS = ["finance", "projects", "hr"] as const;
export type AdminNummernkreiseSection = (typeof ADMIN_NUMMERNKREISE_SECTIONS)[number];
export const DEFAULT_ADMIN_NUMMERNKREISE_SECTION: AdminNummernkreiseSection = "finance";

export const ADMIN_NUMMERNKREISE_SECTION_ROUTES: Record<AdminNummernkreiseSection, string> = {
  finance: Routes.settings.modules.finance.sequences,
  projects: Routes.settings.modules.projects.sequences,
  hr: Routes.settings.modules.hr.sequences,
};

export const ADMIN_NUMMERNKREISE_SECTION_LABEL_KEYS: Record<AdminNummernkreiseSection, string> = {
  finance: "nav.finance",
  projects: "nav.projects",
  hr: "nav.hr",
};

/** Unterseiten Admin → Zugriffsverwaltung. */
export const ADMIN_ZUGRIFF_SECTIONS = ["users", "roles", "taskAssignment"] as const;
export type AdminZugriffSection = (typeof ADMIN_ZUGRIFF_SECTIONS)[number];
export const DEFAULT_ADMIN_ZUGRIFF_SECTION: AdminZugriffSection = "users";

export const ADMIN_ZUGRIFF_SECTION_ROUTES: Record<AdminZugriffSection, string> = {
  users: Routes.settings.access,
  roles: Routes.settings.accessRoles,
  taskAssignment: Routes.settings.accessTaskAssignment,
};

export const ADMIN_ZUGRIFF_SECTION_LABEL_KEYS: Record<AdminZugriffSection, string> = {
  users: "settings.access.actions.users",
  roles: "settings.access.actions.manageRoles",
  taskAssignment: "settings.access.actions.taskAssignment",
};

export const ADMIN_SECTIONS_BY_TAB = {
  allgemein: ADMIN_ALLGEMEIN_SECTIONS,
  unternehmen: ADMIN_UNTERNEHMEN_SECTIONS,
  nummernkreise: ADMIN_NUMMERNKREISE_SECTIONS,
  zugriff: ADMIN_ZUGRIFF_SECTIONS,
} as const;

export type AdminSectionForTab<T extends AdminL3Tab> = (typeof ADMIN_SECTIONS_BY_TAB)[T][number];

const ADMIN_DEFAULT_SECTION_BY_TAB: { [K in AdminL3Tab]: AdminSectionForTab<K> } = {
  allgemein: DEFAULT_ADMIN_ALLGEMEIN_SECTION,
  unternehmen: DEFAULT_ADMIN_UNTERNEHMEN_SECTION,
  nummernkreise: DEFAULT_ADMIN_NUMMERNKREISE_SECTION,
  zugriff: DEFAULT_ADMIN_ZUGRIFF_SECTION,
};

const ADMIN_SECTION_ROUTES_BY_TAB = {
  allgemein: ADMIN_ALLGEMEIN_SECTION_ROUTES,
  unternehmen: ADMIN_UNTERNEHMEN_SECTION_ROUTES,
  nummernkreise: ADMIN_NUMMERNKREISE_SECTION_ROUTES,
  zugriff: ADMIN_ZUGRIFF_SECTION_ROUTES,
} as const;

const ADMIN_SECTION_LABEL_KEYS_BY_TAB = {
  allgemein: ADMIN_ALLGEMEIN_SECTION_LABEL_KEYS,
  unternehmen: ADMIN_UNTERNEHMEN_SECTION_LABEL_KEYS,
  nummernkreise: ADMIN_NUMMERNKREISE_SECTION_LABEL_KEYS,
  zugriff: ADMIN_ZUGRIFF_SECTION_LABEL_KEYS,
} as const;

export function defaultAdminSectionForTab(tab: AdminL3Tab): string {
  return ADMIN_DEFAULT_SECTION_BY_TAB[tab];
}

export function adminSectionRoute(tab: AdminL3Tab, section: string): string {
  const routes = ADMIN_SECTION_ROUTES_BY_TAB[tab] as Record<string, string>;
  return routes[section] ?? routes[defaultAdminSectionForTab(tab)]!;
}

export function adminSectionLabelKey(tab: AdminL3Tab, section: string): string {
  const keys = ADMIN_SECTION_LABEL_KEYS_BY_TAB[tab] as Record<string, string>;
  return keys[section] ?? keys[defaultAdminSectionForTab(tab)]!;
}

export function resolveAdminSection(tab: AdminL3Tab, raw: string | null | undefined): string {
  const allowed = ADMIN_SECTIONS_BY_TAB[tab] as readonly string[];
  if (raw && allowed.includes(raw)) return raw;
  return defaultAdminSectionForTab(tab);
}

/* ------------------------------------------------------------------ */
/* Beschriftungen der Hub-Reiter (Kopfzeilen und Modul-Suche)          */
/* ------------------------------------------------------------------ */

export const EINSATZ_TAB_NAV_KEYS: Record<EinsatzL3Tab, string> = {
  my: "nav.myPlanning",
  calendar: "nav.overallCalendar",
  manager: "nav.manager",
  selfService: "nav.selfService",
  timetracking: "nav.timeTracking",
};

export const PERSONAL_TAB_NAV_KEYS: Record<PersonalL3Tab, string> = {
  overview: "nav.hrOverview",
  employees: "nav.employees",
  periods: "dashboard.personnel.hrCore.payroll.periods",
  data: "dashboard.personnel.hrCore.payroll.tabs.monthlyData",
  allowances: "dashboard.personnel.hrCore.payroll.tabs.allowancesBenefits",
  export: "dashboard.personnel.hrCore.payroll.export",
};

export const VERTRIEB_TAB_NAV_KEYS: Record<VertriebL3Tab, string> = {
  akquiseDashboard: "nav.dashboard",
  pipeline: "nav.crmPipeline",
  leads: "nav.crmLeads",
  opportunities: "nav.crmOpportunities",
  auftragDashboard: "nav.dashboard",
  offers: "nav.offers",
  orders: "nav.orders",
  deliveryNotes: "nav.deliveryNotes",
  invoices: "nav.invoices",
  purchaseOrders: "nav.purchaseOrders",
  creditNotes: "nav.creditNotes",
  dunning: "nav.dunning",
  openItems: "nav.openItems",
};

export const FINANZEN_TAB_NAV_KEYS: Record<FinanzenL3Tab, string> = {
  overview: "nav.financeOverview",
  steering: "finance.navigation.steering",
  planBudget: "finance.navigation.planBudget",
  payments: "finance.navigation.paymentsNav",
  datevExport: "finance.navigation.datevExport",
};

export const PARTNER_TAB_NAV_KEYS: Record<PartnerL3Tab, string> = {
  uebersicht: "nav.partnersOverview",
  customers: "nav.customers",
  vendors: "nav.vendors",
  contacts: "nav.contactBook",
  members: "nav.arni.mitglieder",
};

export const LAGER_TAB_NAV_KEYS: Record<LagerL3Tab, string> = {
  overview: "nav.inventoryOverview",
  articles: "nav.inventoryArticles",
  assets: "nav.assets",
  stock: "nav.inventoryStock",
  movements: "nav.inventoryMovements",
  transfers: "nav.inventoryTransfers",
  reservations: "nav.inventoryReservations",
  counts: "nav.inventoryCounts",
};
