import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  buildMobileNavTiles,
  filterSidebarForMobile,
  MOBILE_HIDDEN_NAV_HREFS,
  MOBILE_HIDDEN_SECTION_IDS,
  MOBILE_TAB_ACTIONS,
  resolveMobileTabActions,
} from "@/lib/nav/mobile-sidebar-items";
import { resolveFavoriteItems } from "@/lib/nav/sidebar-favorites";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

function section(
  id: string,
  items: Array<{ href: string; exact?: boolean; pathPrefix?: string | string[] }>,
): SidebarSection {
  return {
    id,
    label: id,
    items: items.map((item) => ({
      href: item.href,
      label: item.href,
      exact: item.exact,
      pathPrefix: item.pathPrefix,
    })),
  };
}

const fullTree: SidebarSection[] = [
  section("overview", [{ href: Routes.dashboard, exact: true }]),
  section("alltag", [
    { href: Routes.mail.root },
    { href: Routes.mail.calendar },
    { href: Routes.hr.notifications },
    { href: Routes.tasks.root, pathPrefix: Routes.tasks.root },
    { href: Routes.office.root, pathPrefix: Routes.office.root },
  ]),
  section("crm", [
    { href: Routes.crm.dashboard, pathPrefix: Routes.crm.root, exact: true },
    { href: Routes.crm.pipeline },
    { href: Routes.crm.leads, pathPrefix: Routes.crm.leads },
    { href: Routes.crm.opportunities, pathPrefix: Routes.crm.opportunities },
  ]),
  section("projects", [
    { href: Routes.projects.root, pathPrefix: Routes.projects.root },
    { href: Routes.projects.list },
    { href: Routes.org.chart, pathPrefix: Routes.org.chart },
    { href: Routes.projects.siteLogs, pathPrefix: Routes.projects.siteLogs },
    { href: Routes.projects.reportsStatus, pathPrefix: Routes.projects.reportsStatus },
  ]),
  section("partners", [
    { href: Routes.finance.partners, pathPrefix: Routes.finance.partners, exact: true },
    { href: Routes.finance.customers, pathPrefix: Routes.finance.customers },
    { href: Routes.finance.vendors, pathPrefix: Routes.finance.vendors },
    { href: Routes.finance.contacts, pathPrefix: Routes.finance.contacts },
  ]),
  section("sales", [
    { href: Routes.finance.offers, pathPrefix: Routes.finance.offers },
    { href: Routes.finance.orders, pathPrefix: Routes.finance.orders },
    { href: Routes.finance.deliveryNotes, pathPrefix: Routes.finance.deliveryNotes },
    { href: Routes.finance.invoicesCore, pathPrefix: [Routes.finance.invoicesCore, Routes.finance.invoices] },
    { href: Routes.finance.creditNotes, pathPrefix: Routes.finance.creditNotes },
    { href: Routes.finance.dunning, pathPrefix: Routes.finance.dunning },
    { href: Routes.finance.openItems, pathPrefix: Routes.finance.openItems },
  ]),
  section("finance", [
    { href: Routes.finance.receiptScan },
    { href: Routes.finance.root, exact: true },
    { href: Routes.finance.steering, pathPrefix: Routes.finance.steering },
    { href: Routes.finance.planBudget, pathPrefix: Routes.finance.planBudget },
  ]),
  section("inventory", [
    { href: Routes.inventory.root, pathPrefix: Routes.inventory.root, exact: true },
    { href: Routes.inventory.articles, pathPrefix: Routes.inventory.articles },
    { href: Routes.inventory.assets, pathPrefix: Routes.inventory.assets },
    { href: Routes.inventory.stock, pathPrefix: Routes.inventory.stock },
    { href: Routes.inventory.movements, pathPrefix: Routes.inventory.movements },
    { href: Routes.inventory.transfers, pathPrefix: Routes.inventory.transfers },
    { href: Routes.inventory.reservations, pathPrefix: Routes.inventory.reservations },
    { href: Routes.inventory.counts, pathPrefix: Routes.inventory.counts },
  ]),
  section("hr", [
    { href: Routes.hr.root, exact: true },
    { href: Routes.hr.employees },
    { href: Routes.hr.payrollPeriods, pathPrefix: Routes.hr.payrollPeriods },
    { href: Routes.hr.documents },
    { href: Routes.hr.reports },
    { href: Routes.hr.audit },
  ]),
  section("einsatz", [
    { href: Routes.planning.my, pathPrefix: ["/dashboard/planning/my"] },
    { href: Routes.planning.calendar, pathPrefix: ["/dashboard/planning/calendar"] },
    { href: Routes.manager, pathPrefix: Routes.manager },
    { href: Routes.selfService.root, pathPrefix: Routes.selfService.root },
  ]),
  section("automations", [
    { href: Routes.settings.integrations.automations, exact: true },
    { href: Routes.settings.integrations.automationsRuns, pathPrefix: Routes.settings.integrations.automationsRuns },
  ]),
  section("settings", [
    { href: Routes.settings.app.locale, pathPrefix: Routes.settings.app.locale },
    { href: Routes.settings.app.notifications, pathPrefix: Routes.settings.app.notifications },
    { href: Routes.support.tickets, pathPrefix: Routes.support.tickets },
  ]),
];

function hrefsOf(id: string, tree: SidebarSection[]): string[] {
  return tree.find((s) => s.id === id)?.items.map((item) => item.href) ?? [];
}

describe("filterSidebarForMobile", () => {
  it("lässt den Desktop-Baum unverändert", () => {
    expect(filterSidebarForMobile(fullTree, { isMobile: false, pathname: "/dashboard" })).toBe(fullTree);
  });

  it("blendet Automationen und Einstellungen als ganze Sektionen aus", () => {
    expect(MOBILE_HIDDEN_SECTION_IDS.has("automations")).toBe(true);
    expect(MOBILE_HIDDEN_SECTION_IDS.has("settings")).toBe(true);
    const mobile = filterSidebarForMobile(fullTree, { isMobile: true, pathname: "/dashboard/tasks" });
    expect(mobile.map((s) => s.id)).not.toContain("automations");
    expect(mobile.map((s) => s.id)).not.toContain("settings");
  });

  it("behält Alltag und Einsatz vollständig", () => {
    const mobile = filterSidebarForMobile(fullTree, { isMobile: true, pathname: "/dashboard/tasks" });
    expect(hrefsOf("alltag", mobile)).toEqual(hrefsOf("alltag", fullTree));
    expect(hrefsOf("einsatz", mobile)).toEqual(hrefsOf("einsatz", fullTree));
  });

  it("kürzt CRM, Projekte, Partner, Vertrieb, Finanzen, Lager und HR auf Feld-Punkte", () => {
    const mobile = filterSidebarForMobile(fullTree, { isMobile: true, pathname: "/dashboard/tasks" });
    expect(hrefsOf("crm", mobile)).toEqual([
      Routes.crm.pipeline,
      Routes.crm.leads,
      Routes.crm.opportunities,
    ]);
    expect(hrefsOf("projects", mobile)).toEqual([
      Routes.projects.list,
      Routes.projects.siteLogs,
    ]);
    expect(hrefsOf("partners", mobile)).toEqual([
      Routes.finance.customers,
      Routes.finance.contacts,
    ]);
    expect(hrefsOf("sales", mobile)).toEqual([
      Routes.finance.offers,
      Routes.finance.orders,
      Routes.finance.deliveryNotes,
      Routes.finance.invoicesCore,
      Routes.finance.openItems,
    ]);
    expect(hrefsOf("finance", mobile)).toEqual([
      Routes.finance.receiptScan,
    ]);
    expect(hrefsOf("inventory", mobile)).toEqual([
      Routes.inventory.articles,
      Routes.inventory.assets,
      Routes.inventory.stock,
      Routes.inventory.counts,
    ]);
    expect(hrefsOf("hr", mobile)).toEqual([
      Routes.hr.employees,
      Routes.hr.documents,
    ]);
  });

  it("versteckt CRM-Übersicht nicht als Prefix für Pipeline", () => {
    const mobile = filterSidebarForMobile(fullTree, { isMobile: true, pathname: Routes.crm.pipeline });
    expect(hrefsOf("crm", mobile)).toContain(Routes.crm.pipeline);
    expect(hrefsOf("crm", mobile)).not.toContain(Routes.crm.dashboard);
  });

  it("lässt den aktuell geöffneten Hidden-Punkt sichtbar", () => {
    const onSettings = filterSidebarForMobile(fullTree, {
      isMobile: true,
      pathname: Routes.settings.app.locale,
    });
    expect(onSettings.map((s) => s.id)).toContain("settings");
    expect(hrefsOf("settings", onSettings)).toEqual([Routes.settings.app.locale]);

    const onSteering = filterSidebarForMobile(fullTree, {
      isMobile: true,
      pathname: Routes.finance.steering,
    });
    expect(hrefsOf("finance", onSteering)).toContain(Routes.finance.steering);
  });

  it("blendet Favoriten ausgeblendeter Punkte auf Mobile aus", () => {
    const mobile = filterSidebarForMobile(fullTree, { isMobile: true, pathname: "/dashboard/tasks" });
    const favorites = resolveFavoriteItems(
      [Routes.tasks.root, Routes.settings.integrations.automations, Routes.hr.employees],
      mobile,
    );
    expect(favorites.map((item) => item.href)).toEqual([Routes.tasks.root, Routes.hr.employees]);
  });
});

describe("resolveMobileTabActions", () => {
  it("ordnet Module, Suche, Erstellen, Projekte, Atlas", () => {
    expect(MOBILE_TAB_ACTIONS).toEqual(["modules", "search", "create", "favorite", "atlas"]);
    expect(
      resolveMobileTabActions({
        chatEnabled: true,
        atlasEnabled: true,
        createEnabled: true,
      }),
    ).toEqual(["modules", "search", "create", "projects", "atlas"]);
  });

  it("lässt Chat- und Atlas-Brücken die Fußleiste unberührt", () => {
    expect(
      resolveMobileTabActions({
        chatEnabled: false,
        atlasEnabled: false,
        createEnabled: true,
      }),
    ).toEqual(["modules", "search", "create", "projects", "atlas"]);
  });

  it("hält Neu auch ohne Bereichs-Aktionen in der Fußleiste", () => {
    expect(
      resolveMobileTabActions({
        chatEnabled: true,
        atlasEnabled: true,
        createEnabled: false,
      }),
    ).toEqual(["modules", "search", "create", "projects", "atlas"]);
  });
});

describe("buildMobileNavTiles", () => {
  it("nimmt gefilterte Sidebar-Items als Kacheln und lässt Projekte weg", () => {
    const mobile = filterSidebarForMobile(fullTree, { isMobile: true, pathname: "/dashboard/tasks" });
    const tiles = buildMobileNavTiles(mobile);
    expect(tiles.some((tile) => tile.href === Routes.projects.root)).toBe(false);
    expect(tiles.some((tile) => tile.href === Routes.dashboard)).toBe(true);
    expect(tiles.some((tile) => tile.href === Routes.tasks.root)).toBe(true);
  });

  it("zeigt Wiki nur einmal, auch wenn Favorit und Nav dasselbe sind", () => {
    const tiles = buildMobileNavTiles([
      {
        id: "favorites",
        label: "Favoriten",
        items: [{ href: Routes.notes.root, label: "Wiki" }],
      },
      {
        id: "meine-arbeit",
        label: "Meine Arbeit",
        items: [{ href: Routes.notes.root, label: "Wiki" }],
      },
    ]);
    expect(tiles.filter((tile) => tile.href === Routes.notes.root)).toHaveLength(1);
  });

  it("lässt Automationen und Einstellungen auf dem Handy weg, auch unter Unternehmen", () => {
    const mobile = filterSidebarForMobile(
      [
        {
          id: "unternehmen",
          label: "Unternehmen",
          items: [
            { href: Routes.org.chart, label: "Organigramm" },
            { href: Routes.settings.integrations.automations, label: "Automationen" },
            { href: Routes.company.overview, label: "Einstellungen" },
          ],
        },
      ],
      { isMobile: true, pathname: "/dashboard" },
    );
    const tiles = buildMobileNavTiles(mobile);
    expect(tiles.some((tile) => tile.href.includes("automations"))).toBe(false);
    expect(tiles.some((tile) => tile.href === Routes.company.overview)).toBe(false);
  });

  it("hängt Unterpunkte als Select-Optionen an die Kachel", () => {
    const tiles = buildMobileNavTiles([
      {
        id: "company",
        label: "Unternehmen",
        items: [
          {
            href: Routes.org.chart,
            label: "Unternehmen",
            subItems: [
              { href: Routes.org.chart, label: "Organigramm" },
              { href: Routes.hr.employees, label: "Einsatz" },
            ],
          },
        ],
      },
    ]);
    expect(tiles).toEqual([
      {
        href: Routes.org.chart,
        label: "Unternehmen",
        options: [
          { href: Routes.org.chart, label: "Organigramm" },
          { href: Routes.hr.employees, label: "Einsatz" },
        ],
      },
    ]);
  });
});
