/** @vitest-environment jsdom */

import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProjectAbnahmenWorkbench } from "../ProjectAbnahmenWorkbench";

const baseLabels = {
  back: "Back",
  pageTitle: "Acceptance",
  intro: "Intro text",
  firstVersionBadge: "v1",
  projectContextLabel: "Project",
  projectCodeLabel: "Code",
  projectNameLabel: "Name",
  operationalStatusLabel: "Status",
  operationalStatusActive: "Active",
  operationalStatusInactive: "Inactive",
  statusTitle: "Status title",
  statusBody: "Status body",
  contextTitle: "Context title",
  contextBody: "Context body",
  openPointsTitle: "Open",
  openPoint1: "A",
  openPoint2: "B",
  openPoint3: "C",
  prerequisitesTitle: "Prereq",
  prerequisitesBody: "Prereq body",
  dataNote: "Note",
};

describe("ProjectAbnahmenWorkbench", () => {
  it("renders project context and does not show coming soon", () => {
    render(
      <ProjectAbnahmenWorkbench
        projectId="pid-1"
        context={{
          projectId: "pid-1",
          code: "C-1",
          name: "Project One",
          isActive: true,
        }}
        labels={baseLabels}
      />,
    );
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByText("Project One")).toBeTruthy();
    expect(screen.getByText("C-1")).toBeTruthy();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
  });
});
