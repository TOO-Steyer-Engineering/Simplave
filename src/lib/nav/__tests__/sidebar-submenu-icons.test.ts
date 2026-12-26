import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { withUnternehmenNavCtx } from "../arni-menu-ia";
import { resolveSidebarSubmenuIcon } from "../sidebar-submenu-icons";

describe("resolveSidebarSubmenuIcon", () => {
  it("liefert ein Duotone-Icon für Office", () => {
    expect(resolveSidebarSubmenuIcon(Routes.office.root)).not.toBeNull();
  });

  it("ignoriert Query-Strings (Arni ctx und Deep-Links)", () => {
    expect(resolveSidebarSubmenuIcon(withUnternehmenNavCtx(Routes.dashboard))).not.toBeNull();
    expect(resolveSidebarSubmenuIcon(withUnternehmenNavCtx(Routes.org.chart))).not.toBeNull();
    expect(resolveSidebarSubmenuIcon(`${Routes.tasks.root}?task=abc`)).not.toBeNull();
    expect(resolveSidebarSubmenuIcon(`${Routes.notes.root}?note=abc`)).not.toBeNull();
  });

  it("deckt Meine-Arbeit- und Modul-L2-Hrefs ab", () => {
    const hrefs = [
      Routes.dashboard,
      Routes.tasks.root,
      Routes.mail.root,
      Routes.mail.calendar,
      Routes.planning.my,
      Routes.notes.root,
      Routes.files.root,
      Routes.collections.root,
      Routes.selfService.timetracking,
      Routes.projects.root,
      Routes.projects.list,
      Routes.crm.root,
      Routes.finance.partners,
      Routes.finance.sales,
      Routes.finance.root,
      Routes.inventory.root,
      Routes.hr.root,
      Routes.planning.root,
      Routes.documentsPlatform.root,
      Routes.company.overview,
      Routes.org.chart,
      Routes.projects.members,
    ];
    for (const href of hrefs) {
      expect(resolveSidebarSubmenuIcon(href), href).not.toBeNull();
    }
  });

  it("löst Organigram auch mit Unternehmen-ctx auf", () => {
    const orgIcon = resolveSidebarSubmenuIcon(Routes.org.chart);
    const orgUnternehmenIcon = resolveSidebarSubmenuIcon(
      withUnternehmenNavCtx(Routes.org.chart),
    );
    expect(orgIcon).not.toBeNull();
    expect(orgUnternehmenIcon).toBe(orgIcon);
    expect(resolveSidebarSubmenuIcon(Routes.projects.list)).not.toBeNull();
  });

  it("gibt Unternehmen-Modul-L2 (CRM/Finanzen/Lager/Personal) unterschiedliche Icons", () => {
    const crm = resolveSidebarSubmenuIcon(Routes.crm.root);
    const finance = resolveSidebarSubmenuIcon(Routes.finance.root);
    const inventory = resolveSidebarSubmenuIcon(Routes.inventory.root);
    const hr = resolveSidebarSubmenuIcon(Routes.hr.root);
    expect(new Set([crm, finance, inventory, hr]).size).toBe(4);
  });
});
