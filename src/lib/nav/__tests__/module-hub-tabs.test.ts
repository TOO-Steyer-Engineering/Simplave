import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  ADMIN_ALLGEMEIN_SECTION_ROUTES,
  ADMIN_ALLGEMEIN_SECTIONS,
  ADMIN_L3_LEGACY_ROUTES,
  ADMIN_L3_TABS,
  ADMIN_SECTIONS_BY_TAB,
  CRM_L3_TABS,
  DEFAULT_ADMIN_ALLGEMEIN_SECTION,
  DEFAULT_ADMIN_L3_TAB,
  adminSectionLabelKey,
  adminSectionRoute,
  defaultAdminSectionForTab,
  resolveAdminSection,
  DEFAULT_CRM_L3_TAB,
  DEFAULT_EINSATZ_L3_TAB,
  DEFAULT_FINANZEN_L3_TAB,
  DEFAULT_LAGER_L3_TAB,
  DEFAULT_PARTNER_L3_TAB,
  DEFAULT_PERSONAL_L3_TAB,
  DEFAULT_VERTRIEB_L3_TAB,
  EINSATZ_L3_LEGACY_ROUTES,
  EINSATZ_L3_TABS,
  FINANZEN_L3_LEGACY_ROUTES,
  FINANZEN_L3_TABS,
  LAGER_L3_LEGACY_ROUTES,
  LAGER_L3_TABS,
  LAGER_ASSETS_SECTIONS,
  LAGER_LEAF_TABS,
  DEFAULT_LAGER_ASSETS_SECTION,
  lagerChromeLeafTabs,
  resolveLagerAssetsSection,
  PARTNER_L3_LEGACY_ROUTES,
  PARTNER_L3_TABS,
  PERSONAL_L3_LEGACY_ROUTES,
  PERSONAL_L3_TABS,
  VERTRIEB_AKQUISE_TABS,
  VERTRIEB_AUFTRAG_CLUSTER_TABS,
  VERTRIEB_L3_LEGACY_ROUTES,
  VERTRIEB_L3_TABS,
  VERTRIEB_LEAF_TABS,
  adminCanonicalHref,
  crmCanonicalHref,
  crmHubRedirectHref,
  einsatzCanonicalHref,
  finanzenCanonicalHref,
  finanzenHubHref,
  finanzenLegacySearchToHubHref,
  lagerAssetsHubHref,
  lagerAssetsLegacySearchToHubHref,
  lagerCanonicalHref,
  lagerHubHref,
  lagerLegacySearchToHubHref,
  vertriebChromeAkquiseTabs,
  vertriebChromeAuftragTabs,
  vertriebChromeLeafTabs,
  vertriebClusterForTab,
  moduleHubCanonicalHref,
  partnerCanonicalHref,
  partnerVisibleTabs,
  personalCanonicalHref,
  personalHubHref,
  personalLegacySearchToHubHref,
  resolveContextTab,
  vertriebCanonicalHref,
  vertriebDefaultTab,
  vertriebHubHref,
  vertriebLegacySearchToHubHref,
  vertriebVisibleTabs,
} from "../module-hub-tabs";

describe("module-hub-tabs CRM", () => {
  it("hat stabile CRM L3 Tab-IDs", () => {
    expect([...CRM_L3_TABS]).toEqual([
      "overview",
      "pipeline",
      "leads",
      "opportunities",
      "customers",
    ]);
    expect(DEFAULT_CRM_L3_TAB).toBe("overview");
  });

  it("resolved ungültige CRM-tabs auf overview", () => {
    expect(resolveContextTab("nope", CRM_L3_TABS, DEFAULT_CRM_L3_TAB)).toBe("overview");
    expect(resolveContextTab(null, CRM_L3_TABS, DEFAULT_CRM_L3_TAB)).toBe("overview");
    expect(resolveContextTab("pipeline", CRM_L3_TABS, DEFAULT_CRM_L3_TAB)).toBe("pipeline");
    expect(resolveContextTab("customers", CRM_L3_TABS, DEFAULT_CRM_L3_TAB)).toBe("customers");
  });

  it("baut kanonische CRM-Hub-URL", () => {
    expect(crmCanonicalHref("leads")).toBe("/dashboard/crm?tab=leads");
    expect(moduleHubCanonicalHref("/dashboard/crm", "pipeline")).toBe(
      "/dashboard/crm?tab=pipeline",
    );
  });

  it("crmHubRedirectHref mappt Legacy-Tabs auf Vertrieb bzw. Partner-Kunden", () => {
    expect(crmHubRedirectHref(undefined)).toBe("/dashboard/finance/sales?tab=akquiseDashboard");
    expect(crmHubRedirectHref("overview")).toBe("/dashboard/finance/sales?tab=akquiseDashboard");
    expect(crmHubRedirectHref("pipeline")).toBe("/dashboard/finance/sales?tab=pipeline");
    expect(crmHubRedirectHref("leads")).toBe("/dashboard/finance/sales?tab=leads");
    expect(crmHubRedirectHref("opportunities")).toBe("/dashboard/finance/sales?tab=opportunities");
    expect(crmHubRedirectHref("customers")).toBe("/dashboard/finance/partners?tab=customers");
    expect(crmHubRedirectHref("nope")).toBe("/dashboard/finance/sales?tab=akquiseDashboard");
  });
});

describe("module-hub-tabs Partner", () => {
  it("hat stabile Partner L3 Tab-IDs inkl. members", () => {
    expect([...PARTNER_L3_TABS]).toEqual([
      "uebersicht",
      "customers",
      "vendors",
      "contacts",
      "members",
    ]);
    expect(DEFAULT_PARTNER_L3_TAB).toBe("uebersicht");
    expect(partnerCanonicalHref("members")).toBe("/dashboard/finance/partners?tab=members");
    expect(PARTNER_L3_LEGACY_ROUTES.members).toBe(Routes.projects.members);
  });

  it("partnerVisibleTabs blendet members ohne Projects-Read aus", () => {
    expect([...partnerVisibleTabs(true)]).toEqual([...PARTNER_L3_TABS]);
    expect([...partnerVisibleTabs(false)]).toEqual([
      "uebersicht",
      "customers",
      "vendors",
      "contacts",
    ]);
    expect(resolveContextTab("members", partnerVisibleTabs(false), DEFAULT_PARTNER_L3_TAB)).toBe(
      "uebersicht",
    );
  });
});

describe("module-hub-tabs Vertrieb", () => {
  it("hat stabile Vertrieb L3 Tab-IDs (CRM vor AUFTRAG)", () => {
    expect([...VERTRIEB_L3_TABS]).toEqual([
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
    ]);
    expect(DEFAULT_VERTRIEB_L3_TAB).toBe("offers");
    expect(vertriebCanonicalHref("pipeline")).toBe("/dashboard/finance/sales?tab=pipeline");
    expect(vertriebCanonicalHref("dunning")).toBe("/dashboard/finance/sales?tab=dunning");
    expect(VERTRIEB_L3_LEGACY_ROUTES.pipeline).toBe(Routes.crm.pipeline);
    expect(VERTRIEB_L3_LEGACY_ROUTES.leads).toBe(Routes.crm.leads);
    expect(VERTRIEB_L3_LEGACY_ROUTES.opportunities).toBe(Routes.crm.opportunities);
    expect(VERTRIEB_L3_LEGACY_ROUTES.invoices).toBe(Routes.finance.invoicesCore);
    expect(vertriebHubHref("offers", { create: "1" })).toBe(
      "/dashboard/finance/sales?tab=offers&create=1",
    );
    expect(vertriebHubHref("dunning")).toBe(vertriebCanonicalHref("dunning"));
    expect(vertriebLegacySearchToHubHref("openItems", { ok: "saved", tab: "ignore" })).toBe(
      "/dashboard/finance/sales?tab=openItems&ok=saved",
    );
  });

  it("vertriebVisibleTabs und vertriebDefaultTab hängen an den Rechten", () => {
    expect(vertriebVisibleTabs(true, false)).toEqual([
      "akquiseDashboard",
      "pipeline",
      "leads",
      "opportunities",
    ]);
    expect(vertriebDefaultTab(true)).toBe("akquiseDashboard");
    expect(vertriebVisibleTabs(false, true)).toEqual([
      "auftragDashboard",
      "offers",
      "orders",
      "deliveryNotes",
      "invoices",
      "purchaseOrders",
      "creditNotes",
      "dunning",
      "openItems",
    ]);
    expect(vertriebDefaultTab(false, true)).toBe("auftragDashboard");
    expect(vertriebVisibleTabs(true, true)).toEqual([...VERTRIEB_L3_TABS]);
    expect(vertriebVisibleTabs(false, false)).toEqual([]);
    expect(resolveContextTab("pipeline", vertriebVisibleTabs(false, true), vertriebDefaultTab(false, true))).toBe(
      "auftragDashboard",
    );
    expect(resolveContextTab("offers", vertriebVisibleTabs(true, false), vertriebDefaultTab(true, false))).toBe(
      "akquiseDashboard",
    );
  });

  it("Vertrieb-Chrome: Akquise/Auftrag-Selects und Leaf-Tabs", () => {
    expect([...VERTRIEB_AKQUISE_TABS]).toEqual([
      "akquiseDashboard",
      "pipeline",
      "leads",
      "opportunities",
    ]);
    expect([...VERTRIEB_AUFTRAG_CLUSTER_TABS]).toEqual([
      "auftragDashboard",
      "offers",
      "orders",
      "invoices",
      "purchaseOrders",
    ]);
    expect([...VERTRIEB_LEAF_TABS]).toEqual([
      "deliveryNotes",
      "creditNotes",
      "dunning",
      "openItems",
    ]);
    expect(vertriebClusterForTab("akquiseDashboard")).toBe("akquise");
    expect(vertriebClusterForTab("pipeline")).toBe("akquise");
    expect(vertriebClusterForTab("leads")).toBe("akquise");
    expect(vertriebClusterForTab("opportunities")).toBe("akquise");
    expect(vertriebClusterForTab("auftragDashboard")).toBe("auftrag");
    expect(vertriebClusterForTab("offers")).toBe("auftrag");
    expect(vertriebClusterForTab("orders")).toBe("auftrag");
    expect(vertriebClusterForTab("invoices")).toBe("auftrag");
    expect(vertriebClusterForTab("purchaseOrders")).toBe("auftrag");
    expect(vertriebClusterForTab("deliveryNotes")).toBeNull();
    expect(vertriebClusterForTab("creditNotes")).toBeNull();
    expect(vertriebClusterForTab("dunning")).toBeNull();
    expect(vertriebClusterForTab("openItems")).toBeNull();

    const all = vertriebVisibleTabs(true, true);
    expect(vertriebChromeAkquiseTabs(all)).toEqual([
      "akquiseDashboard",
      "pipeline",
      "leads",
      "opportunities",
    ]);
    expect(vertriebChromeAuftragTabs(all)).toEqual([
      "auftragDashboard",
      "offers",
      "orders",
      "invoices",
      "purchaseOrders",
    ]);
    expect(vertriebChromeLeafTabs(all)).toEqual([
      "deliveryNotes",
      "creditNotes",
      "dunning",
      "openItems",
    ]);
    expect(vertriebChromeAkquiseTabs(vertriebVisibleTabs(false, true))).toEqual([]);
    expect(vertriebChromeAuftragTabs(vertriebVisibleTabs(true, false))).toEqual([]);
  });
});

describe("module-hub-tabs Finanzen", () => {
  it("hat stabile Finanzen L3 Tab-IDs (STEUERUNG + overview)", () => {
    expect([...FINANZEN_L3_TABS]).toEqual([
      "overview",
      "steering",
      "planBudget",
      "payments",
      "datevExport",
    ]);
    expect(DEFAULT_FINANZEN_L3_TAB).toBe("overview");
    expect(finanzenCanonicalHref("steering")).toBe("/dashboard/finance?tab=steering");
    expect(FINANZEN_L3_LEGACY_ROUTES.datevExport).toBe(Routes.finance.datevExport);
    expect(finanzenHubHref("planBudget", { saved: "1", scenarioId: "abc" })).toBe(
      "/dashboard/finance?tab=planBudget&saved=1&scenarioId=abc",
    );
    expect(finanzenHubHref("steering")).toBe(finanzenCanonicalHref("steering"));
    expect(finanzenLegacySearchToHubHref("payments", { status: "pending" })).toBe(
      "/dashboard/finance?tab=payments&status=pending",
    );
  });
});

describe("module-hub-tabs Lager", () => {
  it("hat stabile Lager L3 Tab-IDs", () => {
    expect([...LAGER_L3_TABS]).toEqual([
      "overview",
      "articles",
      "assets",
      "stock",
      "movements",
      "transfers",
      "reservations",
      "counts",
    ]);
    expect(DEFAULT_LAGER_L3_TAB).toBe("overview");
    expect(lagerCanonicalHref("stock")).toBe("/dashboard/inventory?tab=stock");
    expect(LAGER_L3_LEGACY_ROUTES.counts).toBe(Routes.inventory.counts);
    expect(lagerHubHref("articles", { ok: "article_created" })).toBe(
      "/dashboard/inventory?tab=articles&ok=article_created",
    );
    expect(lagerHubHref("stock")).toBe(lagerCanonicalHref("stock"));
    expect(
      lagerLegacySearchToHubHref("counts", { ok: "count_completed", extra: ["x"] }),
    ).toBe("/dashboard/inventory?tab=counts&ok=count_completed");
  });

  it("verdichtet Firmenausstattung zu NativeSelect-Sections und Leaf-Tabs", () => {
    expect([...LAGER_ASSETS_SECTIONS]).toEqual([
      "assets",
      "assign",
      "categories",
      "clothing",
    ]);
    expect(DEFAULT_LAGER_ASSETS_SECTION).toBe("assets");
    expect(resolveLagerAssetsSection("clothing")).toBe("clothing");
    expect(resolveLagerAssetsSection("nope")).toBe("assets");
    expect(resolveLagerAssetsSection(undefined)).toBe("assets");
    expect([...LAGER_LEAF_TABS]).not.toContain("assets");
    expect(lagerChromeLeafTabs(LAGER_L3_TABS)).toEqual([...LAGER_LEAF_TABS]);
  });

  it("hält Firmenausstattung im Lager-Hub, auch nach Kleidergrößen-Save", () => {
    expect(lagerAssetsHubHref("clothing", { ok: "sizes_saved" })).toBe(
      "/dashboard/inventory?tab=assets&section=clothing&ok=sizes_saved",
    );
    expect(lagerAssetsHubHref("assets")).toBe("/dashboard/inventory?tab=assets");
    expect(lagerAssetsHubHref("assign", { ok: "asset_assigned" })).toBe(
      "/dashboard/inventory?tab=assets&section=assign&ok=asset_assigned",
    );
    expect(
      lagerAssetsLegacySearchToHubHref({
        tab: "clothing",
        ok: "sizes_saved",
      }),
    ).toBe("/dashboard/inventory?tab=assets&section=clothing&ok=sizes_saved");
    expect(
      lagerAssetsLegacySearchToHubHref({
        tab: "assets",
        status: "AVAILABLE",
      }),
    ).toBe("/dashboard/inventory?tab=assets&status=AVAILABLE");
  });
});

describe("module-hub-tabs Personal", () => {
  it("hat stabile Personal L3 Tab-IDs (overview + employees + payroll)", () => {
    expect([...PERSONAL_L3_TABS]).toEqual([
      "overview",
      "employees",
      "periods",
      "data",
      "allowances",
      "export",
    ]);
    expect(DEFAULT_PERSONAL_L3_TAB).toBe("overview");
    expect(personalCanonicalHref("periods")).toBe("/dashboard/hr?tab=periods");
    expect(PERSONAL_L3_LEGACY_ROUTES.export).toBe(Routes.hr.payrollExport);
    expect(personalHubHref("employees", { ok: "created" })).toBe(
      "/dashboard/hr?tab=employees&ok=created",
    );
    expect(personalHubHref("periods")).toBe(personalCanonicalHref("periods"));
    expect(personalLegacySearchToHubHref("export", { error: "x" })).toBe(
      "/dashboard/hr?tab=export&error=x",
    );
  });
});

describe("module-hub-tabs Einsatz", () => {
  it("hat stabile Einsatz L3 Tab-IDs", () => {
    expect([...EINSATZ_L3_TABS]).toEqual([
      "my",
      "calendar",
      "manager",
      "selfService",
      "timetracking",
    ]);
    expect(DEFAULT_EINSATZ_L3_TAB).toBe("calendar");
    expect(einsatzCanonicalHref("my")).toBe("/dashboard/planning?tab=my");
    expect(EINSATZ_L3_LEGACY_ROUTES.manager).toBe(Routes.manager);
    expect(EINSATZ_L3_LEGACY_ROUTES.timetracking).toBe(Routes.selfService.timetracking);
  });
});

describe("module-hub-tabs Admin", () => {
  it("hat stabile Admin L3 Tab-IDs (Settings/Company-Cluster)", () => {
    expect([...ADMIN_L3_TABS]).toEqual([
      "allgemein",
      "unternehmen",
      "nummernkreise",
      "zugriff",
    ]);
    expect(DEFAULT_ADMIN_L3_TAB).toBe("allgemein");
    expect(adminCanonicalHref("unternehmen")).toBe("/company/overview?tab=unternehmen");
    expect(ADMIN_L3_LEGACY_ROUTES.allgemein).toBe(Routes.settings.app.locale);
    expect(ADMIN_L3_LEGACY_ROUTES.unternehmen).toBe(Routes.company.profile);
    expect(ADMIN_L3_LEGACY_ROUTES.nummernkreise).toBe(Routes.settings.modules.finance.sequences);
    expect(ADMIN_L3_LEGACY_ROUTES.zugriff).toBe(Routes.settings.access);
    expect(resolveContextTab("nope", ADMIN_L3_TABS, DEFAULT_ADMIN_L3_TAB)).toBe("allgemein");
  });

  it("hängt Dokumente als Allgemein-Untertab an", () => {
    expect([...ADMIN_ALLGEMEIN_SECTIONS]).toContain("documents");
    expect(ADMIN_ALLGEMEIN_SECTION_ROUTES.documents).toBe(Routes.settings.modules.documents);
    expect(DEFAULT_ADMIN_ALLGEMEIN_SECTION).toBe("locale");
  });

  it("liefert Unterseiten für alle vier Admin-Cluster inkl. Nummernkreise", () => {
    expect([...ADMIN_SECTIONS_BY_TAB.allgemein]).toEqual([...ADMIN_ALLGEMEIN_SECTIONS]);
    expect([...ADMIN_SECTIONS_BY_TAB.unternehmen]).toEqual([
      "profile",
      "locations",
      "legalEntities",
      "banking",
      "taxes",
      "branding",
    ]);
    expect([...ADMIN_SECTIONS_BY_TAB.nummernkreise]).toEqual(["finance", "projects", "hr"]);
    expect([...ADMIN_SECTIONS_BY_TAB.zugriff]).toEqual(["users", "roles", "taskAssignment"]);

    expect(defaultAdminSectionForTab("nummernkreise")).toBe("finance");
    expect(adminSectionRoute("nummernkreise", "projects")).toBe(
      Routes.settings.modules.projects.sequences,
    );
    expect(adminSectionRoute("unternehmen", "locations")).toBe(Routes.company.locations);
    expect(adminSectionRoute("zugriff", "roles")).toBe(Routes.settings.accessRoles);
    expect(adminSectionLabelKey("nummernkreise", "hr")).toBe("nav.hr");
    expect(resolveAdminSection("nummernkreise", "projects")).toBe("projects");
    expect(resolveAdminSection("nummernkreise", "nope")).toBe("finance");
    expect(resolveAdminSection("allgemein", undefined)).toBe("locale");
  });
});
