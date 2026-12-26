import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  applyLauncherGroupsHeaderShortcutSwap,
  buildSimplaveHubGroups,
  hubTileIconId,
  resolveSimplaveHubTileLabelKey,
  isHeutePath,
  isProjectWorkspacePath,
  isSimplaveHubTileActive,
  isSimplaveRailPathActive,
  simplaveHubTileMatchesHref,
  resolveSimplaveActiveModuleLabelKey,
  resolveSimplaveLastProjectHref,
  SIMPLAVE_LAUNCHER_EVERYDAY_TILES,
  SIMPLAVE_LAUNCHER_TILES,
  SIMPLAVE_TABLET_RAIL,
} from "@/lib/nav/simplave-hub";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { FAVORITES_SECTION_ID } from "@/lib/nav/sidebar-favorites";

const sections: SidebarSection[] = [
  {
    id: FAVORITES_SECTION_ID,
    label: "Favoriten",
    items: [{ href: Routes.tasks.root, label: "Aufgaben" }],
  },
  {
    id: "alltag",
    label: "Alltag",
    items: [
      { href: Routes.planning.calendar, label: "Kalender" },
      { href: Routes.tasks.root, label: "Aufgaben" },
      { href: Routes.mail.calendar, label: "Mail-Kalender" },
    ],
  },
  {
    id: "company",
    label: "Unternehmen",
    items: [
      { href: Routes.finance.invoicesCore, label: "Rechnungen" },
      { href: Routes.hr.employees, label: "Personal" },
    ],
  },
];

const arniCompany: SidebarSection[] = [
  {
    id: "unternehmen",
    label: "Unternehmen",
    items: [
      { href: Routes.finance.sales, label: "Vertrieb" },
      { href: Routes.finance.root, label: "Finanzen" },
      { href: Routes.hr.root, label: "Personal" },
      { href: Routes.inventory.root, label: "Lager" },
      { href: Routes.planning.root, label: "Einsatz" },
      { href: Routes.finance.partners, label: "Beteiligte" },
    ],
  },
];

describe("resolveSimplaveHubTileLabelKey", () => {
  it("mappt Hub-Kacheln auf nav.simplave.* und nav.arni.*", () => {
    expect(resolveSimplaveHubTileLabelKey(Routes.heute)).toBe("nav.simplave.heute");
    expect(resolveSimplaveHubTileLabelKey(Routes.dashboard)).toBe("nav.simplave.leitstand");
    expect(resolveSimplaveHubTileLabelKey("#chat")).toBe("nav.simplave.chat");
    expect(resolveSimplaveHubTileLabelKey(Routes.tasks.root)).toBe("nav.arni.aufgaben");
    expect(resolveSimplaveHubTileLabelKey(Routes.mail.root)).toBe("nav.arni.email");
    expect(resolveSimplaveHubTileLabelKey(Routes.mail.calendar)).toBe("nav.arni.kalender");
    expect(resolveSimplaveHubTileLabelKey(Routes.notes.root)).toBe("nav.arni.wiki");
    expect(resolveSimplaveHubTileLabelKey(Routes.finance.sales)).toBe("nav.arni.vertrieb");
    expect(resolveSimplaveHubTileLabelKey(Routes.finance.root)).toBe("nav.arni.finanzen");
    expect(resolveSimplaveHubTileLabelKey(Routes.inventory.root)).toBe("nav.arni.lager");
    expect(resolveSimplaveHubTileLabelKey(Routes.hr.root)).toBe("nav.arni.personal");
    expect(resolveSimplaveHubTileLabelKey(Routes.planning.root)).toBe("nav.arni.einsatz");
    expect(resolveSimplaveHubTileLabelKey(Routes.finance.partners)).toBe("nav.arni.partner");
  });
});

describe("buildSimplaveHubGroups", () => {
  it("zeigt Alltag und Unternehmen, Heute und Dashboard als Paar, Chat darunter", () => {
    const groups = buildSimplaveHubGroups(sections, {
      chatEnabled: true,
      chatLabel: "Chat",
      dashboardLabel: "Leitstand",
    });
    expect(groups.map((group) => group.id)).toEqual(["everyday", "company"]);
    expect(groups.some((group) => group.id === "favorites")).toBe(false);
    expect(groups[0]?.columns).toBe(3);
    const everyday = groups[0]?.tiles ?? [];
    const lead = everyday.filter((tile) => tile.featured);
    const rest = everyday.filter((tile) => !tile.featured);
    expect(lead.map((tile) => tile.href)).toEqual([Routes.heute, Routes.dashboard, Routes.site]);
    expect(lead.every((tile) => tile.featured)).toBe(true);
    expect(rest[0]?.href).toBe("#chat");
    expect(rest.some((tile) => tile.href === Routes.tasks.root)).toBe(true);
    expect(rest.some((tile) => tile.href === Routes.heute || tile.href === Routes.dashboard)).toBe(
      false,
    );
    expect(groups[1]?.tiles.some((tile) => tile.label === "Personal")).toBe(true);
    expect(
      groups[1]?.tiles.some(
        (tile) => tile.href === Routes.hr.root || tile.href === Routes.hr.employees,
      ),
    ).toBe(true);
    expect(
      groups[1]?.tiles.some(
        (tile) =>
          tile.label === "Rechnungen" ||
          tile.href === Routes.finance.root ||
          tile.href === Routes.finance.invoicesCore,
      ),
    ).toBe(true);
  });

  it("nimmt ARNI-Unternehmen-Hrefs für Finanzen und Personal", () => {
    const groups = buildSimplaveHubGroups(arniCompany);
    const company = groups.find((group) => group.id === "company");
    expect(company?.tiles.map((tile) => tile.label)).toEqual(
      expect.arrayContaining(["Vertrieb", "Finanzen", "Personal", "Lager", "Einsatz", "Beteiligte"]),
    );
    expect(company?.tiles.map((tile) => tile.href)).toEqual(
      expect.arrayContaining([
        Routes.finance.sales,
        Routes.finance.root,
        Routes.hr.root,
        Routes.inventory.root,
        Routes.planning.root,
        Routes.finance.partners,
      ]),
    );
  });
});

describe("hubTileIconId", () => {
  it("gibt für Alltag- und Unternehmen-Kacheln eigene Icons", () => {
    expect(hubTileIconId("#chat")).toBe("chat");
    expect(hubTileIconId(Routes.heute)).toBe("heute");
    expect(hubTileIconId(Routes.dashboard)).toBe("dashboard");
    expect(hubTileIconId(Routes.site)).toBe("site");
    expect(hubTileIconId(Routes.tasks.root)).toBe("tasks");
    expect(hubTileIconId(Routes.finance.root)).toBe("finance");
    expect(hubTileIconId(Routes.hr.root)).toBe("hr");
    expect(hubTileIconId(Routes.inventory.root)).toBe("inventory");
    expect(hubTileIconId("/unknown")).toBe("generic");
  });
});

describe("simplave chrome maps", () => {
  it("hält Launcher- und Schienen-Ziele auf bekannten Routen", () => {
    expect(SIMPLAVE_LAUNCHER_EVERYDAY_TILES.map((tile) => tile.href)).toEqual([
      Routes.site,
      Routes.mail.root,
      Routes.mail.calendar,
      Routes.tasks.root,
      Routes.files.root,
      Routes.notes.root,
      Routes.planning.my,
    ]);
    expect(SIMPLAVE_LAUNCHER_TILES[0]?.href).toBe(Routes.dashboard);
    expect(SIMPLAVE_LAUNCHER_TILES.map((tile) => tile.href)).toEqual([
      Routes.dashboard,
      Routes.projects.root,
      Routes.selfService.timetracking,
      Routes.finance.root,
      Routes.hr.root,
      Routes.inventory.root,
      Routes.planning.root,
      Routes.finance.sales,
      Routes.settings.overview,
    ]);
    expect(SIMPLAVE_TABLET_RAIL.map((item) => item.href)).toEqual([
      Routes.heute,
      Routes.dashboard,
      "#search",
      "#chat",
      "#atlas",
      Routes.mail.root,
      Routes.mail.calendar,
      Routes.tasks.root,
      Routes.selfService.timetracking,
      Routes.files.root,
      Routes.notes.root,
      Routes.planning.my,
      Routes.projects.root,
      Routes.finance.invoicesCore,
      Routes.hr.employees,
    ]);
    expect(SIMPLAVE_TABLET_RAIL[0]?.dayColumn).toBe(true);
    expect(SIMPLAVE_TABLET_RAIL[1]?.exact).toBe(true);
    expect(SIMPLAVE_TABLET_RAIL.find((item) => item.href === "#chat")?.chat).toBe(true);
    expect(SIMPLAVE_TABLET_RAIL.find((item) => item.href === "#atlas")?.atlas).toBe(true);
    expect(isSimplaveRailPathActive(Routes.mail.root, Routes.mail.calendar, SIMPLAVE_TABLET_RAIL)).toBe(false);
    expect(isSimplaveRailPathActive(Routes.mail.calendar, Routes.mail.calendar, SIMPLAVE_TABLET_RAIL)).toBe(true);
    expect(isProjectWorkspacePath(Routes.projects.root)).toBe(true);
    expect(isProjectWorkspacePath(Routes.dashboard)).toBe(false);
    expect(isHeutePath(Routes.heute)).toBe(true);
    expect(isHeutePath("/heute")).toBe(true);
    expect(isHeutePath(Routes.dashboard)).toBe(false);
  });

  it("löst den aktiven Modul-Titel für die Desktop-Topbar auf", () => {
    expect(resolveSimplaveActiveModuleLabelKey(Routes.heute)).toBe("nav.simplave.heute");
    expect(resolveSimplaveActiveModuleLabelKey(Routes.dashboard)).toBe("nav.simplave.leitstand");
    expect(resolveSimplaveActiveModuleLabelKey(`${Routes.projects.root}/abc`)).toBe("nav.arni.projekte");
    expect(resolveSimplaveActiveModuleLabelKey(Routes.tasks.root)).toBe("nav.arni.aufgaben");
    expect(resolveSimplaveActiveModuleLabelKey(Routes.finance.sales)).toBe("nav.crm");
    expect(resolveSimplaveActiveModuleLabelKey(Routes.planning.my)).toBe("nav.myPlanning");
    expect(resolveSimplaveActiveModuleLabelKey(Routes.planning.root)).toBe("nav.simplave.ops");
    expect(resolveSimplaveActiveModuleLabelKey("/unknown")).toBe("nav.simplave.modules");
  });

  it("springt von der Startseite auf die Projektliste, nicht zurück auf sich selbst", () => {
    expect(resolveSimplaveLastProjectHref(null, Routes.heute)).toBe(Routes.projects.root);
    expect(resolveSimplaveLastProjectHref(Routes.heute, Routes.heute)).toBe(Routes.projects.root);
    expect(resolveSimplaveLastProjectHref("/heute", "/heute")).toBe(Routes.projects.root);
    expect(
      resolveSimplaveLastProjectHref(`${Routes.projects.root}/abc`, Routes.heute),
    ).toBe(`${Routes.projects.root}/abc`);
  });
});

describe("simplaveHubTileMatchesHref", () => {
  it("erkennt dieselbe Hub-Kachel inkl. Alias, nicht Kind-Routen", () => {
    expect(simplaveHubTileMatchesHref(Routes.dashboard, Routes.dashboard)).toBe(true);
    expect(simplaveHubTileMatchesHref(Routes.dashboard, Routes.tasks.root)).toBe(false);
    expect(simplaveHubTileMatchesHref(Routes.finance.root, Routes.finance.sales)).toBe(false);
    expect(simplaveHubTileMatchesHref(Routes.finance.root, Routes.finance.partners)).toBe(false);
    expect(simplaveHubTileMatchesHref(Routes.mail.root, Routes.mail.calendar)).toBe(false);
    expect(simplaveHubTileMatchesHref(Routes.finance.root, Routes.finance.invoicesCore)).toBe(true);
  });
});

describe("isSimplaveHubTileActive", () => {
  const tiles = buildSimplaveHubGroups([...sections, ...arniCompany], { chatEnabled: true }).flatMap(
    (group) => group.tiles,
  );

  it("markiert die spezifischste passende Kachel", () => {
    expect(isSimplaveHubTileActive(Routes.tasks.root, Routes.tasks.root, tiles)).toBe(true);
    expect(isSimplaveHubTileActive(Routes.finance.partners, Routes.finance.partners, tiles)).toBe(
      true,
    );
    expect(
      isSimplaveHubTileActive(Routes.finance.sales, `${Routes.crm.root}/pipeline`, tiles),
    ).toBe(true);
    expect(isSimplaveHubTileActive(Routes.finance.root, Routes.finance.partners, tiles)).toBe(
      false,
    );
    expect(isSimplaveHubTileActive(Routes.dashboard, Routes.dashboard, tiles)).toBe(true);
    expect(isSimplaveHubTileActive(Routes.heute, Routes.heute, tiles)).toBe(true);
  });
});

describe("hub chrome source", () => {
  it("nutzt dieselben Bereiche und Namen wie der Rechner", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    expect(hub).toContain("useModuleMenu");
    expect(hub).toContain("areaForPath");
    expect(hub).toContain('role="tablist"');
    expect(hub).toContain("data-mobile-hub-search");
  });

  it("entfernt die Hover-Fläche an Mandant- und Konto-Trigger", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    expect(hub).toContain("SIDEBAR_HUB_MENU_TRIGGER_CLASS");
    expect(hub).toMatch(/SidebarTenantHeader[\s\S]*triggerClassName=\{SIDEBAR_HUB_MENU_TRIGGER_CLASS\}/);
    expect(hub).toMatch(/SidebarUserFooter[\s\S]*triggerClassName=\{SIDEBAR_HUB_MENU_TRIGGER_CLASS\}/);
  });

  it("hält den Hub-Scroll weiß und die Kacheln auf shell-muted-bg", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    expect(hub).toMatch(/data-mobile-nav-hub-scroll[\s\S]*bg-\[var\(--shell-main-bg\)\]/);
    expect(hub).toMatch(/role="tablist"[\s\S]*bg-\[var\(--shell-muted-bg\)\]/);
  });

  it("zeichnet Hub-Kacheln mit Icons und hält Shell-Hosts ohne sichtbare Sidebar", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    const tabBar = readFileSync(new URL("../../../components/shell/MobileTabBar.tsx", import.meta.url), "utf8");
    const shell = readFileSync(new URL("../../../app/(main)/MainShell.tsx", import.meta.url), "utf8");
    expect(hub).toContain("ModuleIcon");
    expect(hub).toContain("useLongPress");
    expect(hub).toContain("writeMobileTabFavoriteHref");
    expect(hub).not.toMatch(/from ["']next\/link["']/);
    expect(hub).toContain("[-webkit-touch-callout:none]");
    expect(hub).toContain("touch-manipulation");
    expect(tabBar).toContain("OPEN_ATLAS_EVENT");
    expect(tabBar).toContain("readMobileTabFavoriteHref");
    expect(tabBar).toContain("SimplaveHubTileIcon");
    expect(tabBar).not.toContain("href={Routes.heute}");
    expect(shell).toContain("data-shell-runtime-hosts");
    expect(shell).not.toContain("SimplaveModuleNav");
    expect(shell).toMatch(/data-mobile-chrome-dock[\s\S]*MainShellPageSubheader[\s\S]*MobileTabBar/);
    expect(shell).toContain('placement="phone-dock"');
    expect(hub).toContain("data-mobile-nav-hub-scroll");
    expect(hub).toContain("data-mobile-nav-account");
    expect(hub).toMatch(
      /data-mobile-nav-hub-scroll[\s\S]*areas\.map[\s\S]*<\/div>\s*<section[\s\S]*data-mobile-nav-account[\s\S]*SidebarUserFooter/,
    );
    expect(hub).toMatch(/data-mobile-nav-account[\s\S]*pb-\[max\(0\.75rem,var\(--mobile-chrome-dock-height,0px\)\)\]/);
  });

  it("setzt den Hub-Kopf wie In-Page-Chrome, ohne Overlay-Safe-Area darüber", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    expect(hub).toContain("data-mobile-first-chrome");
    expect(hub).toContain("px-4 py-3");
    expect(hub).not.toMatch(/data-mobile-first-chrome[\s\S]{0,220}px-3 py-2/);
    expect(hub).not.toContain("MOBILE_SIDEBAR_SHEET_INNER_ATTR");
    expect(hub).not.toContain("data-mobile-sidebar-inner");
  });

  it("lässt den Account-Block ohne sichtbare Rahmenfarbe", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    const account = hub.slice(hub.indexOf("data-mobile-nav-account"));
    expect(account).not.toMatch(/\bborder-t\b/);
    expect(account).toContain('rounded-[5px] border border-transparent');
    expect(account).not.toContain(
      'rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-transparent px-1 py-1',
    );
  });

  it("formatiert die Hub-Glocke wie den Schließen-Button (size-8, Outline)", () => {
    const hub = readFileSync(new URL("../../../components/shell/MobileNavHub.tsx", import.meta.url), "utf8");
    const bell = readFileSync(
      new URL("../../../app/(main)/dashboard/NotificationBell.tsx", import.meta.url),
      "utf8",
    );
    expect(hub).toContain('<NotificationBell variant="icon" />');
    expect(hub).toContain("<CloseButton");
    expect(hub).not.toMatch(/data-mobile-first-chrome[\s\S]*variant="dock"/);
    expect(bell).toMatch(/if \(variant === "icon"\) \{\s*return "relative size-8 shrink-0"/);
    expect(bell).toMatch(/variant === "topbar" \|\| variant === "icon" \? "outline"/);
    expect(bell).toContain('| "icon"');
  });
});

describe("applyLauncherGroupsHeaderShortcutSwap", () => {
  const groups = [
    { id: "everyday", tiles: SIMPLAVE_LAUNCHER_EVERYDAY_TILES },
    { id: "company", tiles: SIMPLAVE_LAUNCHER_TILES },
  ];

  it("tauscht Aufgaben gegen Projekte und entfernt die feste Projekte-Kachel", () => {
    const swapped = applyLauncherGroupsHeaderShortcutSwap(groups, Routes.tasks.root);
    const everyday = swapped.find((group) => group.id === "everyday")?.tiles ?? [];
    const company = swapped.find((group) => group.id === "company")?.tiles ?? [];

    expect(everyday.some((tile) => tile.href === Routes.tasks.root)).toBe(false);
    expect(everyday.some((tile) => tile.href === Routes.projects.root)).toBe(true);
    expect(everyday.find((tile) => tile.href === Routes.projects.root)?.labelKey).toBe(
      "nav.simplave.projects",
    );
    expect(company.some((tile) => tile.href === Routes.projects.root)).toBe(false);
    expect(company.some((tile) => tile.href === Routes.finance.root)).toBe(true);
  });

  it("lässt das Raster stehen, solange Projekte der Kurzbefehl ist", () => {
    const swapped = applyLauncherGroupsHeaderShortcutSwap(groups, Routes.projects.root);
    expect(swapped.find((group) => group.id === "company")?.tiles).toEqual(SIMPLAVE_LAUNCHER_TILES);
  });
});
