import { describe, expect, it } from "vitest";
import { owningSidebarParentHref } from "@/lib/nav/owning-sidebar-parent";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

const section: SidebarSection = {
  id: "s",
  label: "S",
  items: [
    {
      href: "/settings",
      label: "Einstellungen",
      subItems: [
        { href: "/settings/app/locale", label: "Allgemein" },
        { href: "/company/legal", label: "Rechtliches" },
      ],
    },
    { href: "/dashboard/tasks", label: "Aufgaben" },
  ],
};

describe("owningSidebarParentHref", () => {
  it("hebt Kind auf das sichtbare Eltern-Item", () => {
    expect(owningSidebarParentHref(section, "/company/legal")).toBe("/settings");
  });

  it("lässt Blätter ohne Parent unverändert", () => {
    expect(owningSidebarParentHref(section, "/dashboard/tasks")).toBe("/dashboard/tasks");
  });
});
