import { describe, expect, it } from "vitest";

import {
  areaForPath,
  MODULE_AREAS,
  moduleForHref,
  searchModules,
  visibleModuleAreas,
} from "@/lib/nav/module-areas";
import { moduleSubpageLinks } from "@/lib/nav/module-subpages";
import { linkMatchScore, pushRecentPath, resolveRecentDestinations } from "@/lib/nav/recent-destinations";
import { Routes } from "@/lib/routes";

const t = (key: string) =>
  (
    ({
      "nav.simplave.finance": "Finanzen",
      "nav.simplave.projects": "Projekte",
      "nav.mail": "E-Mail",
      "nav.arni.vertrieb": "Vertrieb",
      "nav.invoices": "Rechnungen",
      "nav.offers": "Angebote",
    }) as Record<string, string>
  )[key] ?? key;

const section = (items: { href: string; label: string; subItems?: { href: string; label: string }[] }[]) =>
  [{ items }] as never;

describe("Modul-Bereiche", () => {
  it("drei Bereiche: Zusammenarbeit, Projekte & Baustelle, Kaufmännisch", () => {
    expect(MODULE_AREAS.map((a) => a.id)).toEqual(["collab", "field", "office"]);
    expect(MODULE_AREAS.map((a) => a.modules.length)).toEqual([5, 5, 6]);
    expect(MODULE_AREAS[2].modules.map((m) => m.id)).toEqual(["crm", "finance", "partners", "inventory", "hr", "dashboard"]);
  });

  it("blendet Module ohne Recht aus, Projekte/Baustelle/Leitstand bleiben", () => {
    const areas = visibleModuleAreas(section([{ href: Routes.mail.root, label: "E-Mail" }]));
    const ids = areas.flatMap((a) => a.modules.map((m) => m.id));
    expect(ids).toEqual(["mail", "projects", "site", "dashboard"]);
  });

  it("ordnet Pfade dem Modul zu, auch über Aliase", () => {
    expect(moduleForHref(`${Routes.finance.root}/offers/123`)?.module.id).toBe("finance");
    expect(moduleForHref(Routes.crm.root)?.module.id).toBe("crm");
    expect(areaForPath(`${Routes.projects.root}/abc`)).toBe("field");
    expect(moduleForHref("/irgendwo")).toBeNull();
  });

  it("Suche: Wortanfang zuerst, Unterseiten mit Bereich", () => {
    const navLinks = [
      { href: `${Routes.finance.root}/invoices`, label: "Rechnungen" },
      { href: `${Routes.finance.root}/incoming`, label: "Eingangsrechnungen" },
      { href: `${Routes.finance.root}/offers`, label: "Angebote" },
    ];
    const hits = searchModules("rech", { areas: MODULE_AREAS, navLinks, t });
    expect(hits.map((h) => h.label)).toEqual(["Rechnungen", "Eingangsrechnungen"]);
    expect(hits[0]).toMatchObject({ areaLabelKey: "nav.simplave.areas.office", moduleId: "finance" });
    expect(searchModules("  ", { areas: MODULE_AREAS, navLinks, t })).toEqual([]);
    expect(searchModules("vert", { areas: MODULE_AREAS, navLinks, t })[0].href).toBe(Routes.finance.sales);
  });
});

describe("Zuletzt", () => {
  it("neue Pfade vorne, ohne Doppelte", () => {
    expect(pushRecentPath(["/a", "/b"], "/b")).toEqual(["/b", "/a"]);
  });

  it("zeigt Modul › Seite und fasst Detailseiten zusammen", () => {
    const navLinks = [{ href: `${Routes.finance.root}/offers`, label: "Angebote" }];
    const recent = resolveRecentDestinations(
      [`${Routes.finance.root}/offers/1`, `${Routes.finance.root}/offers/2`, Routes.mail.root, "/settings/x"],
      { areas: MODULE_AREAS, navLinks, t },
    );
    expect(recent.map((r) => r.label)).toEqual(["Finanzen › Angebote", "E-Mail"]);
  });
});

describe("Unterseiten der Module", () => {
  it("findet Rechnungen und Angebote im Vertrieb", () => {
    const navLinks = moduleSubpageLinks(t);
    const hits = searchModules("rech", { areas: MODULE_AREAS, navLinks, t });
    expect(hits[0]).toMatchObject({ label: "Rechnungen", moduleId: "crm", href: `${Routes.finance.sales}?tab=invoices` });
    expect(navLinks.some((l) => l.href.includes("tab=my"))).toBe(false);
  });

  it("Zuletzt erkennt den Reiter eines Hubs", () => {
    expect(linkMatchScore(`${Routes.finance.sales}?tab=offers`, `${Routes.finance.sales}?tab=offers&ok=1`)).toBeGreaterThan(1000);
    expect(linkMatchScore(`${Routes.finance.sales}?tab=offers`, `${Routes.finance.sales}?tab=invoices`)).toBe(-1);
    const recent = resolveRecentDestinations([`${Routes.finance.sales}?tab=offers`], {
      areas: MODULE_AREAS,
      navLinks: moduleSubpageLinks(t),
      t,
    });
    expect(recent[0].label).toBe("Vertrieb › Angebote");
  });
});

