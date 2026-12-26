/** @vitest-environment jsdom */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { LagerHubHeader } from "../LagerHubHeader";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";

const mockReplace = vi.fn();
let mockSearch = new URLSearchParams("tab=articles");

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/inventory",
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, refresh: vi.fn() }),
  useSearchParams: () => mockSearch,
}));

const ACTIVE_SURFACE_RE =
  /(?:^|\s)bg-\[var\(--theme-tint\)\]/;

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="subheader">{inset}</div>;
}

describe("LagerHubHeader", () => {
  it("zeigt Firmenausstattung-Navigation-Menu und Leaf-Tabs im Shell-Subheader", () => {
    mockReplace.mockClear();
    mockSearch = new URLSearchParams("tab=articles");

    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <LagerHubHeader />
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const tabLabels = within(subheader)
      .getAllByRole("button")
      .map((el) => el.textContent?.trim() ?? "");
    expect(tabLabels.slice(0, 3)).toEqual(["Übersicht", "Firmenausstattung", "Artikel"]);

    const assetsTrigger = within(subheader).getByRole("button", { name: "Firmenausstattung" });
    expect(assetsTrigger.className).not.toMatch(ACTIVE_SURFACE_RE);

    expect(within(subheader).getByRole("button", { name: "Artikel" })).toBeTruthy();
    expect(within(subheader).getByRole("button", { name: "Bestände" })).toBeTruthy();
    expect(within(subheader).queryByRole("button", { name: "Inventar" })).toBeNull();

    fireEvent.click(assetsTrigger);
    fireEvent.click(screen.getByRole("button", { name: "Ausgaben" }));
    expect(mockReplace).toHaveBeenCalledWith(
      "/dashboard/inventory?tab=assets&section=assign",
    );
  });

  it("markiert Firmenausstattung-Trigger aktiv bei tab=assets", () => {
    mockReplace.mockClear();
    mockSearch = new URLSearchParams("tab=assets&section=clothing");

    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <LagerHubHeader />
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const assetsTrigger = within(subheader).getByRole("button", { name: "Kleidergrößen" });
    expect(assetsTrigger.className).toMatch(ACTIVE_SURFACE_RE);

    fireEvent.click(assetsTrigger);
    fireEvent.click(screen.getByRole("button", { name: "Inventar" }));
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/inventory?tab=assets");
  });
});
