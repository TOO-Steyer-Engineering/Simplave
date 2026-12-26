import { describe, expect, it } from "vitest";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import {
  FAVORITES_SECTION_ID,
  SIDEBAR_FAVORITES_LIMIT,
  flattenVisibleNavHrefs,
  composeSidebarWithFavorites,
  insertFavoritesSection,
  parseFavoriteHrefs,
  reorderVisibleFavorites,
  resolveFavoriteItems,
  sanitizeFavoriteHrefs,
  toggleFavoriteHref,
  moveFavoriteHrefToFront,
} from "@/lib/nav/sidebar-favorites";

function section(
  id: string,
  items: SidebarSection["items"],
): SidebarSection {
  return { id, label: id, items };
}

const tree: SidebarSection[] = [
  section("dashboard", [
    { href: "/dashboard", label: "Übersicht", exact: true },
    { href: "/dashboard/mail", label: "E-Mail", sidebarDialog: "mail" },
    { href: "/dashboard/self-service/timetracking", label: "Zeiterfassung", sidebarDialog: "timetracking" },
    { href: "/dashboard/tasks", label: "Aufgaben" },
  ]),
  section("crm", [
    {
      href: "/dashboard/crm",
      label: "CRM",
      subItems: [
        { href: "/dashboard/crm/pipeline", label: "Pipeline", hoverCard: { title: "Pipeline", body: "hint" } },
        {
          href: "/dashboard/crm/leads",
          label: "Leads",
          subItems: [{ href: "/dashboard/crm/leads/import", label: "Import" }],
        },
      ],
    },
  ]),
];

describe("flattenVisibleNavHrefs", () => {
  it("indexiert Items und verschachtelte subItems", () => {
    const map = flattenVisibleNavHrefs(tree);
    expect(map.get("/dashboard/crm/pipeline")?.label).toBe("Pipeline");
    expect(map.get("/dashboard/crm/leads/import")?.label).toBe("Import");
    expect(map.get("/dashboard/mail")?.sidebarDialog).toBe("mail");
    expect(map.has("/dashboard/crm")).toBe(true);
  });
});

describe("resolveFavoriteItems", () => {
  it("hält die gespeicherte Reihenfolge und kopiert Label/Dialog flach", () => {
    const items = resolveFavoriteItems(
      ["/dashboard/crm/pipeline", "/dashboard/mail", "/dashboard/self-service/timetracking", "/dashboard/unknown"],
      tree,
    );
    expect(items.map((i) => i.href)).toEqual([
      "/dashboard/crm/pipeline",
      "/dashboard/mail",
      "/dashboard/self-service/timetracking",
    ]);
    expect(items[0]?.label).toBe("Pipeline");
    expect(items[0]?.subItems).toBeUndefined();
    expect(items[0]?.hoverCard).toEqual({ title: "Pipeline", body: "hint" });
    expect(items[1]?.sidebarDialog).toBe("mail");
    expect(items[2]?.sidebarDialog).toBe("timetracking");
  });
});

describe("insertFavoritesSection", () => {
  it("setzt Favoriten direkt nach dashboard, auch ohne Items", () => {
    const withItems = insertFavoritesSection(tree, [{ href: "/dashboard/tasks", label: "Aufgaben" }], {
      label: "Favoriten",
    });
    expect(withItems.map((s) => s.id)).toEqual(["dashboard", FAVORITES_SECTION_ID, "crm"]);
    expect(withItems[1]?.items).toHaveLength(1);

    const empty = insertFavoritesSection(tree, [], { label: "Favoriten" });
    expect(empty.map((s) => s.id)).toEqual(["dashboard", FAVORITES_SECTION_ID, "crm"]);
    expect(empty[1]?.items).toEqual([]);
  });

  it("setzt Favoriten nach alltag, nicht zwischen Übersicht und Alltag", () => {
    const split = [
      section("overview", [{ href: "/dashboard", label: "Übersicht", exact: true }]),
      section("alltag", [{ href: "/dashboard/tasks", label: "Aufgaben" }]),
      section("crm", [{ href: "/dashboard/crm", label: "CRM" }]),
    ];
    expect(insertFavoritesSection(split, [], { label: "Favoriten" }).map((s) => s.id)).toEqual([
      "overview",
      "alltag",
      FAVORITES_SECTION_ID,
      "crm",
    ]);
  });

  it("setzt Favoriten nach oben wenn dashboard fehlt", () => {
    const onlyCrm = insertFavoritesSection([tree[1]!], [], { label: "Favoriten" });
    expect(onlyCrm[0]?.id).toBe(FAVORITES_SECTION_ID);
  });
});

describe("composeSidebarWithFavorites", () => {
  it("ersetzt eine vorhandene Favoriten-Sektion statt sie zu duplizieren", () => {
    const already = insertFavoritesSection(tree, [{ href: "/dashboard", label: "Übersicht" }], {
      label: "Alt",
    });
    const composed = composeSidebarWithFavorites(already, ["/dashboard/tasks"], { label: "Favoriten" });
    expect(composed.filter((section) => section.id === FAVORITES_SECTION_ID)).toHaveLength(1);
    expect(composed.find((section) => section.id === FAVORITES_SECTION_ID)?.items.map((item) => item.href)).toEqual([
      "/dashboard/tasks",
    ]);
  });
});

describe("sanitizeFavoriteHrefs", () => {
  it("dedupliziert, verwirft fremde neue hrefs, behält gespeicherte unsichtbare, cap 20", () => {
    const stored = ["/dashboard/hidden-old"];
    const visible = ["/dashboard/tasks", "/dashboard/crm/pipeline"];
    const next = [
      "/dashboard/tasks",
      "/dashboard/tasks",
      "/dashboard/evil",
      "/dashboard/hidden-old",
      "/dashboard/crm/pipeline",
    ];
    expect(
      sanitizeFavoriteHrefs({ nextHrefs: next, visibleHrefs: visible, storedHrefs: stored }),
    ).toEqual(["/dashboard/tasks", "/dashboard/hidden-old", "/dashboard/crm/pipeline"]);
  });

  it("schneidet auf das Limit", () => {
    const visible = Array.from({ length: 25 }, (_, i) => `/dashboard/x/${i}`);
    const next = [...visible];
    const result = sanitizeFavoriteHrefs({
      nextHrefs: next,
      visibleHrefs: visible,
      storedHrefs: [],
    });
    expect(result).toHaveLength(SIDEBAR_FAVORITES_LIMIT);
    expect(result[0]).toBe("/dashboard/x/0");
  });

  it("verwirft unplausible hrefs", () => {
    expect(
      sanitizeFavoriteHrefs({
        nextHrefs: ["https://evil.test", "//evil", "crm", "/ok"],
        visibleHrefs: ["/ok"],
        storedHrefs: [],
      }),
    ).toEqual(["/ok"]);
  });
});

describe("reorderVisibleFavorites", () => {
  it("sortiert nur sichtbare, unsichtbare behalten den Index", () => {
    expect(
      reorderVisibleFavorites(
        ["/dashboard/a", "/hidden", "/dashboard/b", "/dashboard/c"],
        ["/dashboard/c", "/dashboard/a", "/dashboard/b"],
      ),
    ).toEqual(["/dashboard/c", "/hidden", "/dashboard/a", "/dashboard/b"]);
  });
});

describe("toggleFavoriteHref / parseFavoriteHrefs", () => {
  it("hängt an, no-op bei Duplikat, no-op am Limit, entfernt", () => {
    expect(toggleFavoriteHref(["/a"], "/b", 3)).toEqual(["/a", "/b"]);
    expect(toggleFavoriteHref(["/a"], "/a", 3)).toEqual([]);
    expect(toggleFavoriteHref(["/a", "/b"], "/c", 2)).toEqual(["/a", "/b"]);
  });

  it("parst nur String-Arrays", () => {
    expect(parseFavoriteHrefs(["/a", 1, null, "/b"])).toEqual(["/a", "/b"]);
    expect(parseFavoriteHrefs({ hrefs: ["/a"] })).toEqual([]);
  });
});

describe("moveFavoriteHrefToFront", () => {
  it("setzt einen vorhandenen href an Index 0", () => {
    expect(moveFavoriteHrefToFront(["/a", "/b", "/c"], "/c")).toEqual(["/c", "/a", "/b"]);
  });

  it("ist no-op wenn href fehlt oder schon vorn steht", () => {
    expect(moveFavoriteHrefToFront(["/a", "/b"], "/z")).toEqual(["/a", "/b"]);
    expect(moveFavoriteHrefToFront(["/a", "/b"], "/a")).toEqual(["/a", "/b"]);
  });
});
