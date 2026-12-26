import { describe, expect, it } from "vitest";
import { collectCompactNavSiblings, collectNavSiblings } from "@/lib/nav/collect-nav-siblings";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

const settings: SidebarSection[] = [
  {
    id: "settings",
    label: "Einstellungen",
    items: [
      {
        href: "/settings",
        label: "Einstellungen",
        pathPrefix: ["/settings", "/company"],
        subItems: [
          { href: "/settings/app/locale", label: "Allgemein" },
          { href: "/company/legal", label: "Rechtliches" },
          { href: "/settings/help", label: "Hilfe" },
        ],
      },
    ],
  },
];

describe("collectNavSiblings", () => {
  it("findet Geschwister zur Kindroute", () => {
    const found = collectNavSiblings(settings, "/company/legal");
    expect(found?.parentHref).toBe("/settings");
    expect(found?.currentHref).toBe("/company/legal");
    expect(found?.siblings.map((s) => s.href)).toEqual([
      "/settings/app/locale",
      "/company/legal",
      "/settings/help",
    ]);
    expect(found?.siblings[1]?.label).toBe("Rechtliches");
  });

  it("gibt null ohne subItems", () => {
    const leaf: SidebarSection[] = [
      { id: "tasks", label: "Aufgaben", items: [{ href: "/dashboard/tasks", label: "Liste" }] },
    ];
    expect(collectNavSiblings(leaf, "/dashboard/tasks")).toBeNull();
  });

  it("gibt null bei nur einem Kind", () => {
    const one: SidebarSection[] = [
      {
        id: "x",
        label: "X",
        items: [
          {
            href: "/x",
            label: "X",
            subItems: [{ href: "/x/only", label: "Only" }],
          },
        ],
      },
    ];
    expect(collectNavSiblings(one, "/x/only")).toBeNull();
  });
});

describe("collectCompactNavSiblings", () => {
  it("nimmt die Blätter der Sektion wenn es keine subItems gibt", () => {
    const alltag: SidebarSection[] = [
      {
        id: "alltag",
        label: "Alltag",
        baseHref: "/dashboard/mail",
        items: [
          { href: "/dashboard/mail", label: "E-Mail" },
          { href: "/dashboard/tasks", label: "Aufgaben" },
          { href: "/dashboard/notes", label: "Notizen" },
        ],
      },
    ];
    const found = collectCompactNavSiblings(alltag, "/dashboard/tasks");
    expect(found?.parentHref).toBe("/dashboard/mail");
    expect(found?.currentHref).toBe("/dashboard/tasks");
    expect(found?.siblings.map((s) => s.href)).toEqual([
      "/dashboard/mail",
      "/dashboard/tasks",
      "/dashboard/notes",
    ]);
  });
});
