import { describe, expect, it } from "vitest";
import type { ProjectBrowseRow } from "../load-project-browse-data";
import {
  PROJECTS_WORKSPACE_DASHBOARD_ID,
  groupProjectsWorkspaceList,
  projectsWorkspaceMobileDetailTitle,
} from "../projects-workspace-list";

function row(id: string, name: string): ProjectBrowseRow {
  return {
    id,
    code: id.toUpperCase(),
    name,
    is_active: true,
    status: "ACTIVE",
    updated_at: "2026-01-01T00:00:00Z",
    description: null,
    start_date: null,
    end_date: null,
    actual_start_date: null,
    actual_end_date: null,
    budget_hours: null,
    is_billable: true,
    customer_name: null,
    legal_entity_id: null,
    finance_customer_id: null,
    photo_url: null,
  };
}

describe("groupProjectsWorkspaceList", () => {
  it("hängt Favoriten in favoriteIds-Reihenfolge oben an, Rest behält die Listenreihenfolge", () => {
    const a = row("a", "Alpha");
    const b = row("b", "Beta");
    const c = row("c", "Gamma");
    const grouped = groupProjectsWorkspaceList([a, b, c], ["c", "a", "missing"]);
    expect(PROJECTS_WORKSPACE_DASHBOARD_ID).toBe("__dashboard__");
    expect(grouped.favorites.map((p) => p.id)).toEqual(["c", "a"]);
    expect(grouped.rest.map((p) => p.id)).toEqual(["b"]);
  });
});

describe("projectsWorkspaceMobileDetailTitle", () => {
  it("nimmt den Projektnamen der Auswahl", () => {
    expect(
      projectsWorkspaceMobileDetailTitle({
        selectedId: "a",
        dashboardId: PROJECTS_WORKSPACE_DASHBOARD_ID,
        projectName: "Neubau Maschinenhalle Ostflügel",
        overviewLabel: "Übersicht",
      }),
    ).toBe("Neubau Maschinenhalle Ostflügel");
  });

  it("kürzt umgebendes Leerzeichen und fällt ohne Namen leer", () => {
    expect(
      projectsWorkspaceMobileDetailTitle({
        selectedId: "a",
        dashboardId: PROJECTS_WORKSPACE_DASHBOARD_ID,
        projectName: "  Halle  ",
        overviewLabel: "Übersicht",
      }),
    ).toBe("Halle");
    expect(
      projectsWorkspaceMobileDetailTitle({
        selectedId: "a",
        dashboardId: PROJECTS_WORKSPACE_DASHBOARD_ID,
        projectName: null,
        overviewLabel: "Übersicht",
      }),
    ).toBe("");
  });

  it("zeigt auf der mobilen Übersicht den Überblickstitel", () => {
    expect(
      projectsWorkspaceMobileDetailTitle({
        selectedId: PROJECTS_WORKSPACE_DASHBOARD_ID,
        dashboardId: PROJECTS_WORKSPACE_DASHBOARD_ID,
        projectName: "Sollte nicht erscheinen",
        overviewLabel: "Übersicht",
      }),
    ).toBe("Übersicht");
  });
});
