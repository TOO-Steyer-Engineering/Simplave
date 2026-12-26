/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ShellPageTitle } from "../ShellPageTitle";
import { ShellHubSectionProvider } from "../ShellHubSectionContext";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "../ShellHeaderInset";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="header">{inset}</div>;
}

describe("ShellPageTitle", () => {
  it("legt ohne Aktionen keinen Seitentitel im Header an", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellPageTitle title="Finance-Dokumente" description="Subtitle" />
      </ShellHeaderInsetProvider>,
    );

    expect(screen.getByTestId("header").textContent).not.toContain("Finance-Dokumente");
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("registriert Aktionen im Header, ohne h1", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellPageTitle title="Finance-Dokumente" trailing={<button type="button">Neu</button>} />
      </ShellHeaderInsetProvider>,
    );

    expect(screen.getByRole("button", { name: "Neu" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByTestId("header").textContent).not.toContain("Finance-Dokumente");
  });

  it("skips header inside ShellHubSectionProvider", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellHubSectionProvider>
          <ShellPageTitle title="Finance-Dokumente" trailing={<button type="button">Neu</button>} />
        </ShellHubSectionProvider>
      </ShellHeaderInsetProvider>,
    );

    expect(screen.queryByRole("button", { name: "Neu" })).toBeNull();
  });
});
