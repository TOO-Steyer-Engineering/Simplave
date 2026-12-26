/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it, vi } from "vitest";

import { Routes } from "@/lib/routes";
import { buildSimplaveHubGroups } from "@/lib/nav/simplave-hub";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import {
  applyMobileTabFavoriteHubSwap,
  MOBILE_TAB_FAVORITE_CHANGE_EVENT,
  MOBILE_TAB_FAVORITE_DEFAULT_HREF,
  MOBILE_TAB_FAVORITE_STORAGE_KEY,
  readMobileTabFavoriteHref,
  writeMobileTabFavoriteHref,
} from "@/lib/nav/mobile-tab-favorite";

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

describe("mobile-tab-favorite", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("liest Projekte als Standard", () => {
    expect(readMobileTabFavoriteHref()).toBe(MOBILE_TAB_FAVORITE_DEFAULT_HREF);
    expect(MOBILE_TAB_FAVORITE_DEFAULT_HREF).toBe(Routes.projects.root);
  });

  it("speichert und liest einen Hub-Favoriten", () => {
    const listener = vi.fn();
    window.addEventListener(MOBILE_TAB_FAVORITE_CHANGE_EVENT, listener);

    writeMobileTabFavoriteHref(Routes.mail.root);

    expect(localStorage.getItem(MOBILE_TAB_FAVORITE_STORAGE_KEY)).toBe(Routes.mail.root);
    expect(readMobileTabFavoriteHref()).toBe(Routes.mail.root);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("tauscht den Tab-Favoriten im Hub gegen Projekte aus", () => {
    const groups = buildSimplaveHubGroups(arniCompany);
    const companyBefore = groups.find((group) => group.id === "company");
    expect(companyBefore?.tiles.some((tile) => tile.href === Routes.planning.root)).toBe(true);
    expect(companyBefore?.tiles.some((tile) => tile.href === Routes.projects.root)).toBe(false);

    const swapped = applyMobileTabFavoriteHubSwap(
      groups,
      Routes.planning.root,
      "Projekte",
    );
    const companyAfter = swapped.find((group) => group.id === "company");
    expect(companyAfter?.tiles.some((tile) => tile.href === Routes.planning.root)).toBe(false);
    expect(companyAfter?.tiles.some((tile) => tile.href === Routes.projects.root)).toBe(true);
    expect(
      companyAfter?.tiles.find((tile) => tile.href === Routes.projects.root)?.label,
    ).toBe("Projekte");
  });

  it("laesst den Hub unveraendert, wenn Projekte der Tab-Favorit ist", () => {
    const groups = buildSimplaveHubGroups(arniCompany);
    const swapped = applyMobileTabFavoriteHubSwap(
      groups,
      MOBILE_TAB_FAVORITE_DEFAULT_HREF,
      "Projekte",
    );
    expect(swapped).toEqual(groups);
  });

  it("tauscht nur Leitstand gegen Projekte, nicht alle /dashboard-Kacheln", () => {
    const groups = buildSimplaveHubGroups(arniCompany, { chatEnabled: true });
    const swapped = applyMobileTabFavoriteHubSwap(groups, Routes.dashboard, "Projekte");
    const everyday = swapped.find((group) => group.id === "everyday");
    const company = swapped.find((group) => group.id === "company");

    expect(everyday?.tiles.some((tile) => tile.href === Routes.dashboard)).toBe(false);
    expect(everyday?.tiles.some((tile) => tile.href === Routes.projects.root)).toBe(true);
    expect(everyday?.tiles.some((tile) => tile.href === Routes.heute)).toBe(true);
    expect(everyday?.tiles.some((tile) => tile.href === "#chat")).toBe(true);
    expect(everyday?.tiles.length).toBeGreaterThan(2);
    expect(company?.tiles.some((tile) => tile.href === Routes.finance.sales)).toBe(true);
    expect(company?.tiles.some((tile) => tile.href === Routes.finance.root)).toBe(true);
    expect(company?.tiles.some((tile) => tile.href === Routes.hr.root)).toBe(true);
    expect(company?.tiles.some((tile) => tile.href === Routes.projects.root)).toBe(false);
  });

  it("laesst Vertrieb und Beteiligte stehen, wenn Finanzen der Tab-Favorit ist", () => {
    const groups = buildSimplaveHubGroups(arniCompany);
    const swapped = applyMobileTabFavoriteHubSwap(groups, Routes.finance.root, "Projekte");
    const company = swapped.find((group) => group.id === "company");

    expect(company?.tiles.some((tile) => tile.href === Routes.finance.root)).toBe(false);
    expect(company?.tiles.some((tile) => tile.href === Routes.projects.root)).toBe(true);
    expect(company?.tiles.some((tile) => tile.href === Routes.finance.sales)).toBe(true);
    expect(company?.tiles.some((tile) => tile.href === Routes.finance.partners)).toBe(true);
  });
});
