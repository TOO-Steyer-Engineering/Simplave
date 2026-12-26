/** @vitest-environment jsdom */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { VertriebHubHeader } from "../VertriebHubHeader";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import { VERTRIEB_L3_TABS } from "@/lib/nav/module-hub-tabs";

const mockReplace = vi.fn();
let mockSearch = new URLSearchParams("tab=pipeline");

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/finance/sales",
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, refresh: vi.fn() }),
  useSearchParams: () => mockSearch,
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useSimplaveLayout: () => "desktop",
}));

const ACTIVE_SURFACE_RE =
  /(?:^|\s)bg-\[var\(--theme-tint\)\]/;

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="subheader">{inset}</div>;
}

describe("VertriebHubHeader", () => {
  it("zeigt Akquise/Auftrag-Navigation-Menu und Leaf-Tabs im Shell-Subheader", () => {
    mockReplace.mockClear();
    mockSearch = new URLSearchParams("tab=akquiseDashboard");

    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <VertriebHubHeader tabs={VERTRIEB_L3_TABS} defaultTab="akquiseDashboard" />
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    expect(subheader.querySelector("[data-shell-tab-chrome]")).not.toBeNull();

    const akquiseTrigger = within(subheader).getByRole("button", { name: "Dashboard" });
    const auftragTrigger = within(subheader).getByRole("button", { name: "Auftrag" });
    expect(akquiseTrigger.className).toMatch(ACTIVE_SURFACE_RE);
    expect(auftragTrigger.className).not.toMatch(ACTIVE_SURFACE_RE);

    expect(within(subheader).getByRole("button", { name: "Lieferscheine" })).toBeTruthy();
    expect(within(subheader).getByRole("button", { name: "Gutschriften" })).toBeTruthy();
    expect(within(subheader).getByRole("button", { name: "Mahnungen" })).toBeTruthy();
    expect(within(subheader).getByRole("button", { name: "Offene Posten" })).toBeTruthy();
    expect(within(subheader).queryByRole("button", { name: "Pipeline" })).toBeNull();
    expect(within(subheader).queryByRole("button", { name: "Angebote" })).toBeNull();
    expect(within(subheader).queryByRole("button", { name: "Rechnungen" })).toBeNull();

    fireEvent.click(auftragTrigger);
    fireEvent.click(screen.getByRole("button", { name: "Bestellungen" }));
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/finance/sales?tab=orders");
  });

  it("hält Filterbuttons rechts in derselben Zeile wie Akquise/Auftrag", () => {
    mockSearch = new URLSearchParams("tab=deliveryNotes");

    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <VertriebHubHeader tabs={VERTRIEB_L3_TABS} defaultTab="akquiseDashboard" />
          <ListBrowsePageHeader
            title="Lieferscheine"
            searchValue=""
            onSearchChange={() => {}}
            toolbarEnd={<button type="button">Filter</button>}
          />
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const row = subheader.querySelector("[data-shell-subheader-row]");
    const chrome = subheader.querySelector("[data-shell-tab-chrome]");
    const actions = subheader.querySelector("[data-shell-subheader-actions]");
    expect(row).not.toBeNull();
    expect(row!.className).toMatch(/\bflex-nowrap\b/);
    expect(chrome!.className).toMatch(/\bflex-1\b/);
    expect(chrome!.className).toMatch(/\bmax-h-7\b/);
    expect(chrome!.className).not.toMatch(/(?:^|\s)w-full(?:\s|$)/);
    expect(within(chrome as HTMLElement).getByRole("button", { name: "Akquise" })).toBeTruthy();
    expect(within(actions as HTMLElement).getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(within(chrome as HTMLElement).queryByRole("button", { name: "Filter" })).toBeNull();
  });
});
