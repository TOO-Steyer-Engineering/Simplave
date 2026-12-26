/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-mobile", () => ({
  useMaxWidth: () => true,
  useIsMobile: () => true,
  useSimplaveLayout: () => "phone",
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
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

describe("DashboardGrid mobile scroll", () => {
  it("füllt die Restfläche und scrollt selbst bis hinter den letzten Block", () => {
    const { container } = render(
      <DashboardGrid
        title="Dashboard"
        initialWidgets={[]}
        availableMetrics={[]}
        availablePanels={[]}
        panelContext={{
          currentUserId: "u1",
          employeeId: null,
          assigneeOptions: [],
          canAssignToOthers: false,
          actionItems: [],
          tasks: [],
        }}
      />,
    );

    const root = container.querySelector("[data-dashboard-scroll]");
    expect(root?.getAttribute("data-dashboard-scroll")).toBe("fill");
    expect(root?.className).toContain("overflow-y-auto");
    expect(root?.className).toContain("overscroll-none");
    expect(root?.className).toContain("flex-1");
    expect(root?.className).not.toMatch(/(?:^|\s)overflow-visible(?:\s|$)/);
    expect(container.querySelector("[data-mobile-scroll-end]")).not.toBeNull();
    expect(container.querySelector("[data-mobile-first-chrome]")).toBeNull();
    expect(container.querySelector("[data-mobile-scroll-safe-top]")).toBeNull();
  });

  it("blendet Anpassen auf dem Telefon aus", () => {
    render(
      <DashboardGrid
        title="Dashboard"
        initialWidgets={[]}
        availableMetrics={[]}
        availablePanels={[]}
        panelContext={{
          currentUserId: "u1",
          employeeId: null,
          assigneeOptions: [],
          canAssignToOthers: false,
          actionItems: [],
          tasks: [],
        }}
      />,
    );

    expect(screen.queryByRole("button", { name: "dashboard.builder.customize" })).toBeNull();
  });

  it("zeigt auf dem Handy keine Stempeluhr mehr im Dashboard", () => {
    render(
      <DashboardGrid
        title="Dashboard"
        initialWidgets={[]}
        availableMetrics={[]}
        availablePanels={[]}
        panelContext={{
          currentUserId: "u1",
          employeeId: "emp-1",
          assigneeOptions: [],
          canAssignToOthers: false,
          actionItems: [],
          tasks: [],
        }}
      />,
    );

    expect(screen.queryByTestId("mobile-punch-clock")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Dashboard" })).toBeNull();
    expect(screen.queryByRole("button", { name: "selfService.punch.title" })).toBeNull();
  });
});
