/** @vitest-environment jsdom */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { AdminHubHeader } from "../AdminHubHeader";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";

const mockReplace = vi.fn();
let mockSearch = new URLSearchParams("tab=allgemein&section=design");

vi.mock("next/navigation", () => ({
  usePathname: () => "/company/overview",
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, refresh: vi.fn() }),
  useSearchParams: () => mockSearch,
}));

const ACTIVE_SURFACE_RE =
  /(?:^|\s)bg-\[var\(--theme-tint\)\]/;

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="subheader">{inset}</div>;
}

describe("AdminHubHeader", () => {
  it("zeigt drei Navigation-Menu-Cluster und Zugriffsverwaltung als flachen Tab", () => {
    mockReplace.mockClear();
    mockSearch = new URLSearchParams("tab=allgemein&section=design");

    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <AdminHubHeader />
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const chrome = subheader.querySelector("[data-shell-context-tabs]");
    expect(chrome).not.toBeNull();

    const allgemeinTrigger = within(subheader).getByRole("button", { name: "Design" });
    const nummernkreiseTrigger = within(subheader).getByRole("button", { name: "Nummernkreise" });
    expect(allgemeinTrigger.className).toMatch(ACTIVE_SURFACE_RE);
    expect(nummernkreiseTrigger.className).not.toMatch(ACTIVE_SURFACE_RE);

    fireEvent.click(nummernkreiseTrigger);
    fireEvent.click(screen.getByRole("button", { name: "Projekte" }));
    expect(mockReplace).toHaveBeenCalledWith(
      "/company/overview?tab=nummernkreise&section=projects",
    );

    const accessButton = within(subheader).getByRole("button", {
      name: "Zugriffsverwaltung",
    });
    expect(accessButton.hasAttribute("data-active")).toBe(false);
    fireEvent.click(accessButton);
    expect(mockReplace).toHaveBeenCalledWith("/company/overview?tab=zugriff");
  });

  it("markiert Zugriffsverwaltung aktiv ohne Dropdown", () => {
    mockReplace.mockClear();
    mockSearch = new URLSearchParams("tab=zugriff&section=roles");

    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <AdminHubHeader />
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    expect(within(subheader).queryByRole("tablist")).toBeNull();

    const accessButton = within(subheader).getByRole("button", {
      name: "Zugriffsverwaltung",
    });
    expect(accessButton.hasAttribute("data-active")).toBe(true);
    fireEvent.click(accessButton);
    expect(mockReplace).toHaveBeenCalledWith("/company/overview?tab=zugriff");
  });
});
