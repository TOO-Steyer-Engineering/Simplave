/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { patchArniSidebarCurrentProject } from "../patch-arni-sidebar-current-project";
import { Routes } from "@/lib/routes";
import type { SidebarSection } from "../sidebar-nav-utils";

const PROJECT_ID = "11fe8066-f977-4ae0-8cb0-beb55b56540c";

function projekteSection(items: SidebarSection["items"]): SidebarSection[] {
  return [
    {
      id: "projekte",
      label: "Projekte",
      items,
    },
  ];
}

describe("patchArniSidebarCurrentProject", () => {
  it("lässt den flachen Projekte-L1 unverändert (kein openProject-Unterpunkt)", () => {
    const sections = projekteSection([
      { href: Routes.projects.root, label: "Projekte", pathPrefix: Routes.projects.root },
    ]);

    const patched = patchArniSidebarCurrentProject(
      sections,
      `/dashboard/projects/${PROJECT_ID}?tab=aufgaben`,
      {
        id: PROJECT_ID,
        label: "Klinikum Eppendorf",
        code: "KEP",
      },
    );

    expect(patched).toEqual(sections);
  });
});
