/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { NavDensityProvider } from "@/lib/nav/nav-density-context";
import { SidebarUserFooter } from "../SidebarUserFooter";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/app/(main)/actions/logout", () => ({
  logoutAction: vi.fn(),
}));

vi.mock("@/app/(main)/actions/localeOverride", () => ({
  setLocaleOverrideAction: vi.fn(),
}));

vi.mock("@/app/(main)/actions/user-avatar", () => ({
  uploadUserAvatar: vi.fn(),
}));

function renderFooter() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <NavDensityProvider userId="user-1" sections={[]}>
        <SidebarProvider>
          <SidebarUserFooter userEmail="demo@nordbau.example" />
        </SidebarProvider>
      </NavDensityProvider>
    </I18nProvider>,
  );
}

describe("SidebarUserFooter nav density", () => {
  it("zeigt keinen Kompakt-Navigation-Menüpunkt mehr", () => {
    renderFooter();
    fireEvent.click(screen.getByRole("button", { name: /demo/i }));
    expect(screen.getByRole("menuitem", { name: "Design" })).toBeTruthy();
    expect(
      screen.queryByRole("menuitem", {
        name: "Darstellung der Navigation umschalten",
      }),
    ).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Kompakt-Navigation aus" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Kompakt-Navigation an" })).toBeNull();
  });
});
