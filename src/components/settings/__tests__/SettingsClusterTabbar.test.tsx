/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { SettingsClusterTabbar } from "@/components/settings/SettingsClusterTabbar";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => Routes.settings.app.design,
  useRouter: () => ({ push: mockPush, replace: vi.fn(), refresh: vi.fn() }),
}));

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="subheader">{inset}</div>;
}

describe("SettingsClusterTabbar", () => {
  it("zeigt ContextTabs-Cluster auf Allgemein-Seiten", () => {
    mockPush.mockClear();
    render(
      <I18nProvider locale="de" messages={de}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <SettingsClusterTabbar>
            <p>Inhalt</p>
          </SettingsClusterTabbar>
        </ShellHeaderInsetProvider>
      </I18nProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    expect(subheader.querySelector("[data-shell-tab-nav-list]")).not.toBeNull();
    expect(screen.getByRole("navigation", { name: "Allgemein" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Design" }).hasAttribute("data-active")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Sprache, Region & Formate" })).toBeTruthy();
    expect(screen.getByText("Inhalt")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sprache, Region & Formate" }));
    expect(mockPush).toHaveBeenCalledWith(Routes.settings.app.locale);
  });
});
