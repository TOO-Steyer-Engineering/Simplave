/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-mobile", () => ({
  useMaxWidth: () => false,
  useIsMobile: () => false,
  useSimplaveLayout: () => "desktop",
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
  useLocale: () => "de",
}));

vi.mock("next/dynamic", () => ({
  default: () => () => null,
}));

vi.mock("@/app/(main)/dashboard/_actions/dashboard-layout", () => ({
  saveDashboardLayout: vi.fn(),
  resetDashboardLayout: vi.fn(),
}));

vi.mock("../AddWidgetPicker", () => ({
  AddWidgetPicker: () => null,
}));

vi.mock("@/components/shell/PageShellHeader", () => ({
  PageShellHeader: ({ trailing }: { title: string; trailing?: ReactNode }) => <>{trailing}</>,
}));

import { DashboardGrid } from "../DashboardGrid";

const emptyContext = {
  currentUserId: "u1",
  employeeId: null,
  assigneeOptions: [],
  canAssignToOthers: false,
  actionItems: [],
  tasks: [],
};

describe("DashboardGrid desktop scroll", () => {
  it("lässt das Board mitwachsen statt es auf den Viewport zu sperren", () => {
    const { container } = render(
      <DashboardGrid
        title="Dashboard"
        initialWidgets={[]}
        availableMetrics={[]}
        availablePanels={[]}
        panelContext={emptyContext}
      />,
    );

    const root = container.querySelector("[data-dashboard-scroll]");
    expect(root?.getAttribute("data-dashboard-scroll")).toBe("fill");
    expect(root?.className).not.toContain("overflow-hidden");
    expect(root?.className).not.toContain("lg:h-full");
    expect(root?.className).not.toContain("lg:overflow-hidden");
  });

  it("zeigt keine Stempeluhr mehr im Dashboard-Kopf", () => {
    render(
      <DashboardGrid
        title="Dashboard"
        initialWidgets={[]}
        availableMetrics={[]}
        availablePanels={[]}
        panelContext={{ ...emptyContext, employeeId: "emp-1" }}
      />,
    );

    expect(screen.queryByRole("button", { name: "selfService.punch.title" })).toBeNull();
  });

  it("hebt GridStack-Außenmargin gegen Shell-p-2 auf (kein doppeltes Padding)", () => {
    const { container } = render(
      <DashboardGrid
        title="Dashboard"
        initialWidgets={[
          {
            i: "w1",
            kind: "panel",
            panelId: "panel.tasks",
            chart: "list",
            x: 0,
            y: 0,
            w: 4,
            h: 4,
          },
        ]}
        availableMetrics={[]}
        availablePanels={[
          {
            id: "panel.tasks",
            labelKey: "dashboard.panels.tasks",
            defaultChart: "list",
            supportedCharts: ["list", "grid"],
          },
        ]}
        panelContext={emptyContext}
      />,
    );

    const canvas = container.querySelector("[data-dashboard-grid-canvas]");
    expect(canvas).not.toBeNull();
    expect(canvas?.className).toContain("-m-2");
  });

  it("setzt Anpassen in die Leitstand-H1-Zeile, nicht in den sticky Subheader", () => {
    const { container } = render(
      <DashboardGrid
        title="Leitstand"
        initialWidgets={[]}
        availableMetrics={[]}
        availablePanels={[]}
        panelContext={emptyContext}
      />,
    );

    const moduleHeader = container.querySelector("[data-simplave-module-page-header]");
    const customize = screen.getByRole("button", { name: "dashboard.builder.customize" });
    expect(moduleHeader).not.toBeNull();
    // Der Modulname steht in der oberen Leiste; die Kopfzeile zeigt Datum und Kalenderwoche.
    expect(moduleHeader?.textContent).toContain("nav.simplave.week");
    expect(moduleHeader?.contains(customize)).toBe(true);
  });
});
