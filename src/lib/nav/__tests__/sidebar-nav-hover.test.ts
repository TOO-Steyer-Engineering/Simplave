import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import { createTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import {
  SIDEBAR_NAV_HOVER_HREFS,
  resolveSidebarNavHoverCard,
  sidebarNavHoverI18nKeys,
} from "@/lib/nav/sidebar-nav-hover";

describe("sidebar-nav-hover", () => {
  it("liefert Hover-Keys für alle Kern-Sidebar-Routen", () => {
    expect(SIDEBAR_NAV_HOVER_HREFS.length).toBeGreaterThan(80);
    expect(sidebarNavHoverI18nKeys(Routes.dashboard)).toEqual({
      titleKey: "nav.overview",
      bodyKey: "dashboard.overview.subtitle",
    });
    expect(sidebarNavHoverI18nKeys(Routes.finance.root)).toEqual({
      titleKey: "finance.navigation.overviewHoverTitle",
      bodyKey: "finance.navigation.overviewHoverBody",
    });
  });

  it("resolveSidebarNavHoverCard übersetzt Keys", () => {
    const t = (key: string) => `t:${key}`;
    expect(resolveSidebarNavHoverCard(Routes.tasks.root, t)).toEqual({
      title: "t:nav.tasks",
      body: "t:dashboard.tasks.pageSubtitle",
    });
    expect(resolveSidebarNavHoverCard("/unknown", t)).toBeUndefined();
  });

  it("alle Hover-Keys sind in de.ts aufgelöst (keine rohen Variablen in der Sidebar)", () => {
    const t = createTranslator(de);
    const unresolved: string[] = [];
    for (const href of SIDEBAR_NAV_HOVER_HREFS) {
      const keys = sidebarNavHoverI18nKeys(href);
      if (!keys) continue;
      for (const key of [keys.titleKey, keys.bodyKey]) {
        if (t(key) === key) unresolved.push(`${href} → ${key}`);
      }
    }
    expect(unresolved).toEqual([]);
  });
});
