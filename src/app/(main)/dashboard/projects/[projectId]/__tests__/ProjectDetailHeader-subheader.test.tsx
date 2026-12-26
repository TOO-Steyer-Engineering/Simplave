/** @vitest-environment jsdom */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import {
  ProjectsWorkspaceDetailHeaderSlotProvider,
  useProjectsWorkspaceDetailHeaderSlotRender,
} from "../../ProjectsWorkspaceDetailHeaderSlot";
import { useIsMobile } from "@/hooks/use-mobile";
import { ProjectDetailHeader } from "../ProjectDetailHeader";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/projects/p1",
  useSearchParams: () => new URLSearchParams("tab=aufgaben"),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/hooks/use-mobile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/use-mobile")>();
  return {
    ...actual,
    useIsMobile: vi.fn(() => false),
  };
});

vi.mock("../../actions", () => ({
  toggleFavorite: vi.fn(),
  archiveProject: vi.fn(),
  unarchiveProject: vi.fn(),
}));

function PhoneDockSubheader() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="phone-dock">{inset}</div>;
}

function WorkspaceDetailHeader() {
  const detailHeaderSlot = useProjectsWorkspaceDetailHeaderSlotRender();
  return (
    <header data-testid="workspace-detail-header">
      <button type="button" aria-label="common.back">back</button>
      {detailHeaderSlot}
    </header>
  );
}

describe("ProjectDetailHeader split panel", () => {
  beforeEach(() => {
    vi.mocked(useIsMobile).mockReturnValue(false);
  });

  it("legt die L3-Tabs auf Desktop über den Detailinhalt, nicht in den sticky Shell-Subheader", () => {
    render(
      <ShellHeaderInsetProvider>
        <PhoneDockSubheader />
        <div data-testid="detail-pane">
          <ProjectDetailHeader projectId="p1" isActive isFavorite={false} />
        </div>
      </ShellHeaderInsetProvider>,
    );

    const detail = screen.getByTestId("detail-pane");
    expect(detail.textContent ?? "").toContain("projects.detail.tabs.aufgaben");
    expect(detail.textContent ?? "").toContain("projects.detail.tabs.overview");
    expect(screen.getByTestId("phone-dock").textContent ?? "").not.toContain(
      "projects.detail.tabs.aufgaben",
    );
    expect(document.querySelector("header")).toBeNull();
  });

  it("legt die L3-Tabs auf dem Phone ins Dock über der Tab-Bar", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);

    render(
      <ShellHeaderInsetProvider>
        <ProjectsWorkspaceDetailHeaderSlotProvider>
          <PhoneDockSubheader />
          <WorkspaceDetailHeader />
          <div data-testid="detail-pane">
            <ProjectDetailHeader projectId="p1" isActive isFavorite={false} />
          </div>
        </ProjectsWorkspaceDetailHeaderSlotProvider>
      </ShellHeaderInsetProvider>,
    );

    const phoneDock = screen.getByTestId("phone-dock");
    expect(phoneDock.textContent ?? "").toContain("projects.detail.tabs.aufgaben");
    expect(phoneDock.textContent ?? "").toContain("projects.detail.tabs.overview");
    expect(screen.getByTestId("detail-pane").textContent ?? "").not.toContain(
      "projects.detail.tabs.aufgaben",
    );
    expect(phoneDock.textContent ?? "").not.toContain("common.actions");
    expect(
      within(screen.getByTestId("workspace-detail-header")).getByRole("button", {
        name: "common.actions",
      }),
    ).toBeTruthy();
  });

  it("hält Aktionen neben den Tabs im Detail-Panel", () => {
    render(
      <ShellHeaderInsetProvider>
        <PhoneDockSubheader />
        <div data-testid="detail-pane">
          <ProjectDetailHeader projectId="p1" isActive isFavorite={false} />
        </div>
      </ShellHeaderInsetProvider>,
    );

    const detail = screen.getByTestId("detail-pane");
    expect(within(detail).getByRole("button", { name: "common.actions" })).toBeTruthy();
    expect(screen.getByTestId("phone-dock").textContent ?? "").not.toContain("common.actions");
  });

  it("nimmt Favorit in das Aktionen-Menü auf", () => {
    render(
      <ProjectsWorkspaceDetailHeaderSlotProvider>
        <div data-testid="detail-pane">
          <ProjectDetailHeader projectId="p1" isActive isFavorite={false} />
        </div>
      </ProjectsWorkspaceDetailHeaderSlotProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    expect(screen.getByRole("menuitem", { name: "projects.list.addToFavorites" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "projects.list.archive" })).toBeTruthy();
  });
});
