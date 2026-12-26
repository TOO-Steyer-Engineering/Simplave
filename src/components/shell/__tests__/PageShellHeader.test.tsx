/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PageShellHeader } from "../PageShellHeader";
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

describe("PageShellHeader", () => {
  it("rendert keinen Seitentitel als h1", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <PageShellHeader title="Rechnungsverwaltung" trailing={<button type="button">Neu</button>} />
      </ShellHeaderInsetProvider>,
    );

    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByTestId("header").textContent).not.toContain("Rechnungsverwaltung");
    expect(screen.getByRole("button", { name: "Neu" })).toBeTruthy();
  });

  it("legt ohne Aktionen keinen Subheader an", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <PageShellHeader title="Rechnungsverwaltung" />
      </ShellHeaderInsetProvider>,
    );

    expect(screen.getByTestId("header").textContent).toBe("");
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
