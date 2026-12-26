import { describe, expect, it } from "vitest";
import {
  arniSidebarProjectHoverCard,
  buildArniSidebarSections,
} from "../build-arni-sidebar-sections";
import { getActiveItemHrefInSection } from "../sidebar-nav-utils";
import { Routes } from "@/lib/routes";

const t = (k: string) => k;

describe("buildArniSidebarSections", () => {
  it("liefert Dashboard plus Meine-Arbeit-/Unternehmen-Accordions und flaches Projekte-L1", () => {
    const sections = buildArniSidebarSections({
      t,
      canMail: true,
      canCalendar: true,
      canNotesNav: true,
      canFilesNav: true,
      canSeeCrm: true,
      canFinance: true,
      canInventory: true,
      canHr: true,
      canPlanning: true,
      openProject: {
        id: "p1",
        label: "Projekt X",
        code: "PX",
        description: "Lange Beschreibung",
      },
      favoriteProjects: [{ id: "p2", label: "Fav B", code: "FB" }],
    });
    expect(sections.map((s) => s.id)).toEqual([
      "dashboard",
      "meine-arbeit",
      "projekte",
      "unternehmen",
    ]);
    expect(sections.some((s) => s.id === "settings")).toBe(false);
    const dashboard = sections.find((s) => s.id === "dashboard")!;
    expect(dashboard.items).toEqual([
      expect.objectContaining({ href: Routes.dashboard, exact: true }),
    ]);
    const meineArbeit = sections.find((s) => s.id === "meine-arbeit")!;
    expect(meineArbeit.items.every((i) => i.href !== Routes.dashboard)).toBe(true);
    expect(meineArbeit.baseHref).toBe(Routes.tasks.root);
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    const hrefs = unternehmen.items.map((i) => i.href);
    expect(hrefs.some((h) => h.includes("/crm"))).toBe(false);
    expect(hrefs).toContain(Routes.finance.sales);
    expect(unternehmen.items.some((i) => i.href === Routes.company.overview)).toBe(true);
    expect(
      unternehmen.items.some((i) => i.href === `${Routes.dashboard}?ctx=unternehmen`),
    ).toBe(false);
    expect(unternehmen.baseHref).toBe(`${Routes.org.chart}?ctx=unternehmen`);
    expect(unternehmen.items.every((i) => !i.href.includes("/projects/list"))).toBe(true);
    expect(unternehmen.items.every((i) => i.href !== Routes.dashboard)).toBe(true);
    const projekte = sections.find((s) => s.id === "projekte")!;
    expect(projekte.items.map((i) => i.label)).toEqual(["nav.arni.projekte"]);
    expect(projekte.items[0]).toEqual(
      expect.objectContaining({
        href: Routes.projects.root,
        pathPrefix: Routes.projects.root,
      }),
    );
    expect(projekte.items.every((i) => !i.sidebarOpenProjectSlot)).toBe(true);
  });

  it("arniSidebarProjectHoverCard: Titel + Code/Beschreibung", () => {
    expect(
      arniSidebarProjectHoverCard({
        id: "1",
        label: "Titel",
        code: "C1",
        description: "  Desc  ",
      }),
    ).toEqual({ title: "Titel", body: "C1 · Desc" });
    expect(arniSidebarProjectHoverCard({ id: "1", label: "Nur Titel" })).toEqual({
      title: "Nur Titel",
      body: "—",
    });
  });

  it("Unternehmen-Sheet-L2 trägt ctx=unternehmen; Einstellungen bleibt ohne ctx auf /company/overview", () => {
    const sections = buildArniSidebarSections({
      t,
      canNotesNav: true,
      canFilesNav: true,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    const hrefs = unternehmen.items.map((i) => i.href);
    expect(hrefs.some((h) => h.includes("/tasks"))).toBe(false);
    expect(hrefs.some((h) => h.includes("/notes"))).toBe(false);
    expect(hrefs.some((h) => h.includes("/files"))).toBe(false);
    expect(hrefs.some((h) => h.includes("timetracking"))).toBe(false);
    const sheetShared = unternehmen.items.filter(
      (i) =>
        i.href.includes("/org/chart") ||
        i.href.startsWith("/dashboard?"),
    );
    for (const item of sheetShared) {
      expect(item.href).toContain("ctx=unternehmen");
    }
    expect(unternehmen.items.every((i) => !i.href.includes("/projects/members"))).toBe(true);
    const einstellungen = unternehmen.items.find((i) => i.href === Routes.company.overview);
    expect(einstellungen).toBeDefined();
    expect(einstellungen!.label).toBe("nav.arni.einstellungen");
    expect(einstellungen!.href).not.toContain("ctx=");
  });

  it("Einstellungen steht unter Automationen am Ende der Unternehmen-L2", () => {
    const withAuto = buildArniSidebarSections({
      t,
      canFinance: true,
      showAutomationsNav: true,
    });
    const unternehmen = withAuto.find((s) => s.id === "unternehmen")!;
    const hrefs = unternehmen.items.map((i) => i.href);
    const autoIdx = hrefs.indexOf(Routes.settings.integrations.automations);
    const settingsIdx = hrefs.indexOf(Routes.company.overview);
    expect(autoIdx).toBeGreaterThanOrEqual(0);
    expect(settingsIdx).toBe(hrefs.length - 1);
    expect(settingsIdx).toBe(autoIdx + 1);

    const withoutAuto = buildArniSidebarSections({
      t,
      canFinance: true,
      showAutomationsNav: false,
    });
    const unternehmenOff = withoutAuto.find((s) => s.id === "unternehmen")!;
    const hrefsOff = unternehmenOff.items.map((i) => i.href);
    expect(hrefsOff.at(-1)).toBe(Routes.company.overview);
    expect(hrefsOff.includes(Routes.settings.integrations.automations)).toBe(false);
  });

  it("hat keine Sidebar-Section mit id settings", () => {
    const sections = buildArniSidebarSections({ t });
    expect(sections.map((s) => s.id)).not.toContain("settings");
    expect(sections.every((s) => s.id !== "settings")).toBe(true);
  });

  it("Meine Arbeit: Dateien ja, Office kein eigenes L2; Collections optional", () => {
    const withCollections = buildArniSidebarSections({
      t,
      canFilesNav: true,
      canCollectionsNav: true,
    });
    const meineArbeit = withCollections.find((s) => s.id === "meine-arbeit")!;
    expect(meineArbeit.items.some((i) => i.href.includes("/files"))).toBe(true);
    expect(meineArbeit.items.filter((i) => i.href.includes("/office")).length).toBe(0);
    expect(meineArbeit.items.some((i) => i.href === Routes.collections.root)).toBe(true);

    const withoutCollections = buildArniSidebarSections({
      t,
      canFilesNav: true,
      canCollectionsNav: false,
    });
    const meineArbeit2 = withoutCollections.find((s) => s.id === "meine-arbeit")!;
    expect(meineArbeit2.items.some((i) => i.href === Routes.collections.root)).toBe(false);
  });

  it("Unternehmen-Sheet ohne Mitglieder-Leaf; Partner-Modul heißt weiterhin nav.arni.partner", () => {
    const sections = buildArniSidebarSections({
      t,
      canFinance: true,
      canNotesNav: true,
      canFilesNav: true,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    expect(unternehmen.items.every((i) => !i.href.includes("/projects/members"))).toBe(true);
    expect(unternehmen.items.some((i) => i.label === "nav.arni.partner")).toBe(true);
  });

  it("Automationen nur bei Flag; Dokumentenplattform nicht in Unternehmen-Sidebar", () => {
    const on = buildArniSidebarSections({
      t,
      showAutomationsNav: true,
    });
    const unternehmenOn = on.find((s) => s.id === "unternehmen")!;
    expect(
      unternehmenOn.items.some((i) => i.href === Routes.documentsPlatform.root),
    ).toBe(false);
    expect(
      unternehmenOn.items.some((i) =>
        i.href.includes("/settings/integrations/automations"),
      ),
    ).toBe(true);

    const off = buildArniSidebarSections({
      t,
      showAutomationsNav: false,
    });
    const unternehmenOff = off.find((s) => s.id === "unternehmen")!;
    expect(
      unternehmenOff.items.some((i) => i.href === Routes.documentsPlatform.root),
    ).toBe(false);
    expect(
      unternehmenOff.items.some((i) =>
        i.href.includes("/settings/integrations/automations"),
      ),
    ).toBe(false);
  });

  it("zeigt Vertrieb bei CRM ohne Finance und hält Lead-Detail aktiv", () => {
    const sections = buildArniSidebarSections({
      t,
      canSeeCrm: true,
      canFinance: false,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    const vertrieb = unternehmen.items.find((i) => i.href === Routes.finance.sales);
    expect(vertrieb).toBeDefined();
    expect(unternehmen.items.some((i) => i.href === Routes.crm.root)).toBe(false);
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/crm/leads/abc")).toBe(
      Routes.finance.sales,
    );
  });

  it("zeigt Vertrieb bei Finance ohne CRM", () => {
    const sections = buildArniSidebarSections({
      t,
      canSeeCrm: false,
      canFinance: true,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    expect(unternehmen.items.some((i) => i.href === Routes.finance.sales)).toBe(true);
    expect(unternehmen.items.some((i) => i.href === Routes.crm.root)).toBe(false);
  });

  it("zeigt kein Vertrieb ohne CRM und ohne Finance", () => {
    const sections = buildArniSidebarSections({
      t,
      canSeeCrm: false,
      canFinance: false,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    expect(unternehmen.items.some((i) => i.href === Routes.finance.sales)).toBe(false);
  });
});
