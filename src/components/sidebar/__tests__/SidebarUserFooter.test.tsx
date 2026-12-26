/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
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

function renderFooter(
  props: { userEmail?: string; userDisplayName?: string } = {},
) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <SidebarProvider>
        <SidebarUserFooter
          userEmail={props.userEmail ?? "demo@nordbau.example"}
          userDisplayName={props.userDisplayName}
        />
      </SidebarProvider>
    </I18nProvider>,
  );
}

describe("SidebarUserFooter display name", () => {
  it("zeigt Vor- und Nachname im Trigger und blendet die E-Mail aus", () => {
    renderFooter({
      userDisplayName: "Max Mustermann",
      userEmail: "max@example.com",
    });

    const trigger = document.getElementById("sidebar-user-menu-trigger");
    expect(trigger?.textContent).toContain("Max Mustermann");
    expect(trigger?.textContent).not.toContain("max@example.com");
    expect(trigger?.querySelectorAll("span.truncate")).toHaveLength(1);
  });

  it("in der Tablet-Schiene zeigt der Trigger nur den Avatar ohne Namen", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <SidebarProvider>
          <SidebarUserFooter
            placement="rail"
            userEmail="max@example.com"
            userDisplayName="Max Mustermann"
          />
        </SidebarProvider>
      </I18nProvider>,
    );

    const trigger = document.getElementById("sidebar-user-menu-trigger");
    expect(trigger).toBeTruthy();
    expect(trigger?.textContent).not.toContain("Max Mustermann");
    expect(trigger?.querySelector("[data-slot='avatar']")).toBeTruthy();
  });

  it("im Header zeigt der Trigger nur das Avatarbild ohne Namen", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <SidebarProvider>
          <SidebarUserFooter
            placement="header"
            userEmail="max@example.com"
            userDisplayName="Max Mustermann"
          />
        </SidebarProvider>
      </I18nProvider>,
    );

    const trigger = document.getElementById("shell-header-user-menu-trigger");
    expect(trigger).toBeTruthy();
    expect(trigger?.textContent).not.toContain("Max Mustermann");
    expect(trigger?.querySelector("[data-slot='avatar']")).toBeTruthy();
    expect(document.getElementById("sidebar-user-menu-trigger")).toBeNull();
  });
});

describe("SidebarUserFooter avatar file input", () => {
  it("hält das Avatar-Datei-Input aus dem sichtbaren Layout", () => {
    renderFooter();

    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"][accept="image/jpeg,image/png,image/webp"]',
    );

    expect(input).toBeTruthy();
    expect(input?.hidden).toBe(true);
  });
});
