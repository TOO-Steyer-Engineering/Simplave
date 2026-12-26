import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { filterSidebarForEmployeeProfile } from "@/lib/nav/filter-sidebar-for-employee-profile";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

function section(
  id: string,
  items: SidebarSection["items"],
): SidebarSection {
  return { id, label: id, items };
}

const tree: SidebarSection[] = [
  section("einsatz", [
    { href: Routes.planning.my, label: "Meine Planung" },
    { href: Routes.selfService.root, label: "Self-Service" },
    { href: Routes.selfService.timetracking, label: "Zeiterfassung" },
    { href: Routes.selfService.assets, label: "Meine Ausrüstung" },
  ]),
];

describe("filterSidebarForEmployeeProfile", () => {
  it("lässt Zeiterfassung stehen, wenn ein Mitarbeiterprofil verknüpft ist", () => {
    const filtered = filterSidebarForEmployeeProfile(tree, true);
    expect(filtered[0]?.items.map((item) => item.href)).toContain(Routes.selfService.timetracking);
  });

  it("blendet Zeiterfassung ohne Mitarbeiterprofil aus", () => {
    const filtered = filterSidebarForEmployeeProfile(tree, false);
    expect(filtered[0]?.items.map((item) => item.href)).toEqual([
      Routes.planning.my,
      Routes.selfService.root,
      Routes.selfService.assets,
    ]);
  });

  it("entfernt Zeiterfassung auch aus verschachtelten Unterpunkten", () => {
    const nested: SidebarSection[] = [
      section("einsatz", [
        {
          href: Routes.selfService.root,
          label: "Self-Service",
          subItems: [
            { href: Routes.selfService.timetracking, label: "Zeiterfassung" },
            { href: Routes.selfService.assets, label: "Meine Ausrüstung" },
          ],
        },
      ]),
    ];
    const filtered = filterSidebarForEmployeeProfile(nested, false);
    expect(filtered[0]?.items[0]?.subItems?.map((item) => item.href)).toEqual([Routes.selfService.assets]);
  });
});
