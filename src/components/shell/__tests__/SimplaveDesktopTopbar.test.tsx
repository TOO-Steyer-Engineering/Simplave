/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Routes } from "@/lib/routes";

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

const push = vi.fn();
const pathnameMock = vi.fn((): string => Routes.heute);

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
  useRouter: () => ({ push }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/components/brand/BrandLogo", () => ({
  BrandMark: () => <span data-testid="brand-mark" />,
}));

vi.mock("@/components/shell/ShellCreateMenu", () => ({
  ShellCreateMenu: () => <button type="button">create</button>,
}));

vi.mock("@/lib/ai/ai-chat-bridge-context", () => ({
  useAiChatBridgeOptional: () => ({ setOpen: vi.fn() }),
}));

const setChatOpen = vi.fn();

vi.mock("@/lib/chat/internal-chat-bridge-context", () => ({
  useInternalChatBridgeOptional: () => ({ setOpen: setChatOpen, unreadCount: 0 }),
}));

vi.mock("@/components/sidebar/SidebarUserFooter", () => ({
  SidebarUserFooter: ({
    placement,
    userDisplayName,
  }: {
    placement?: string;
    userDisplayName?: string | null;
  }) =>
    placement === "launcher" ? (
      <button type="button" data-testid="launcher-account-user">
        {userDisplayName ?? "user"}
      </button>
    ) : (
      <button type="button" data-testid="account-menu" data-placement={placement}>
        account
      </button>
    ),
}));

vi.mock("@/components/sidebar/SidebarTenantHeader", () => ({
  SidebarTenantHeader: ({ tenants }: { tenants: { tenantName: string }[] }) => (
    <button type="button" data-testid="launcher-account-tenant">
      {tenants[0]?.tenantName}
    </button>
  ),
}));

import { ShellAreaProvider } from "@/components/shell/ShellAreaContext";
import { SimplaveDesktopTopbar } from "@/components/shell/SimplaveDesktopTopbar";
import { SimplaveModuleLauncher } from "@/components/shell/SimplaveModuleLauncher";

describe("SimplaveDesktopTopbar", () => {
  beforeEach(() => {
    localStorage.clear();
    push.mockClear();
  });

  it("bietet am Desktop ein Kontomenü und verlinkt das Logo auf Heute", () => {
    pathnameMock.mockReturnValue(Routes.dashboard);
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar />
      </ShellAreaProvider>,
    );

    expect(screen.getByTestId("account-menu").getAttribute("data-placement")).toBe("header");
    expect(screen.getByRole("link", { name: "nav.simplave.heute" }).getAttribute("href")).toBe(Routes.heute);
  });

  it("öffnet von der Startseite die Projektliste", () => {
    pathnameMock.mockReturnValue(Routes.heute);
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
      </ShellAreaProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.projects" }));
    expect(push).toHaveBeenCalledWith(Routes.projects.root);
  });

  it("benennt das aktive Modul im Titel und zeigt Module plus Projekte, auch im Projektbereich", () => {
    pathnameMock.mockReturnValue(`${Routes.projects.root}/abc`);
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher />
      </ShellAreaProvider>,
    );

    expect(screen.getByText("nav.arni.projekte", { selector: "span" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "nav.simplave.projects" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    expect(screen.getByRole("dialog", { name: "nav.simplave.modules" })).toBeTruthy();
  });

  it("zeigt am Module-Knopf das 2x2-Grid wie im Mockup", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
      </ShellAreaProvider>,
    );
    const modules = screen.getByRole("button", { name: "nav.simplave.modules" });
    expect(modules.querySelector("svg.lucide-layout-grid")).toBeTruthy();
  });

  it("blendet Heute über den Schalter in der Topbar", () => {
    const onHeuteToggle = vi.fn();
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled heuteOpen onHeuteToggle={onHeuteToggle} />
      </ShellAreaProvider>,
    );

    const heute = screen.getByRole("button", { name: "nav.simplave.heute" });
    expect(heute.getAttribute("aria-expanded")).toBe("true");
    expect(heute.getAttribute("aria-controls")).toBe("simplave-day-column");
    fireEvent.click(heute);
    expect(onHeuteToggle).toHaveBeenCalledOnce();
  });

  it("zeigt Chat rechts neben Suche und öffnet den internen Chat", () => {
    setChatOpen.mockClear();
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled chatEnabled />
      </ShellAreaProvider>,
    );

    const search = screen.getByRole("button", { name: "nav.simplave.search" });
    const chat = screen.getByRole("button", { name: "nav.simplave.chat" });
    const atlas = screen.getByRole("button", { name: "nav.simplave.atlas" });
    const modules = screen.getByRole("button", { name: "nav.simplave.modules" });
    for (const button of [search, chat, atlas, modules]) {
      expect(button.className).toContain("rounded-[5px]");
    }
    expect(search.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(chat);
    expect(setChatOpen).toHaveBeenCalledWith(true);
  });

  it("blendet Chat aus, wenn Chat nicht freigeschaltet ist", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
      </ShellAreaProvider>,
    );
    expect(screen.queryByRole("button", { name: "nav.simplave.chat" })).toBeNull();
  });

  it("zeigt drei Arbeitsbereiche als Spalten", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher />
      </ShellAreaProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const areas = [...document.querySelectorAll("[data-simplave-launcher-area]")].map((el) =>
      el.getAttribute("data-simplave-launcher-area"),
    );
    expect(areas).toEqual(["collab", "field", "office"]);
    expect(screen.getByText("nav.simplave.areas.collab")).toBeTruthy();
    expect(screen.getByText("nav.simplave.areas.field")).toBeTruthy();
    expect(screen.getByText("nav.simplave.areas.office")).toBeTruthy();
  });

  it("ordnet Module ihrem Bereich zu", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher />
      </ShellAreaProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const ids = (area: string) =>
      [...document.querySelectorAll(`[data-simplave-launcher-area="${area}"] [data-simplave-launcher-module]`)].map((el) =>
        el.getAttribute("data-simplave-launcher-module"),
      );
    expect(ids("collab")).toEqual(["mail", "calendar", "tasks", "notes", "files"]);
    expect(ids("field")).toEqual(["projects", "site", "time", "ops", "myPlanning"]);
    expect(ids("office")).toEqual(["crm", "finance", "partners", "inventory", "hr", "dashboard"]);
  });

  it("springt per Suche und Enter direkt zum ersten Treffer", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher />
      </ShellAreaProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const search = document.querySelector("[data-simplave-launcher-search]") as HTMLInputElement;
    fireEvent.change(search, { target: { value: "nav.tasks" } });
    expect(document.querySelector("[data-simplave-launcher-area]")).toBeNull();
    fireEvent.keyDown(search, { key: "Enter" });
    expect(push).toHaveBeenCalledWith(Routes.tasks.root);
  });

  it("legt den Launcher als durchscheinendes Overlay über den Bildschirm", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher />
      </ShellAreaProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const dialog = screen.getByRole("dialog", { name: "nav.simplave.modules" });
    expect(dialog.className).toMatch(/backdrop-blur/);
    expect(dialog.className).toMatch(/\/(?:[1-9][0-9]|[1-9])\b|bg-black\//);
    expect(dialog.className).toMatch(/items-center/);
    expect(dialog.className).toMatch(/justify-center/);
    expect(fireEvent.contextMenu(dialog)).toBe(false);
    fireEvent.click(dialog);
    expect(dialog.getAttribute("data-state")).toBe("closed");
    expect(dialog.getAttribute("aria-hidden")).toBe("true");
  });

  it("legt per Rechtsklick Aufgaben in die Kopfzeile, das Modul bleibt im Menü", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher />
      </ShellAreaProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const launcherTasks = () => document.querySelector('[data-simplave-launcher-module="tasks"]') as HTMLElement;
    fireEvent.contextMenu(launcherTasks());
    fireEvent.click(screen.getByRole("menuitem", { name: "nav.simplave.desktopShortcutMenu" }));

    expect(launcherTasks()).toBeTruthy();
    expect(document.querySelector('[data-simplave-launcher-module="projects"]')).toBeTruthy();
    fireEvent.click(launcherTasks());
    expect(push).toHaveBeenCalledWith(Routes.tasks.root);
  });

  it("zeigt Mandant, Benutzer und Einstellungen unter den Bereichen", () => {
    render(
      <ShellAreaProvider>
        <SimplaveDesktopTopbar atlasEnabled />
        <SimplaveModuleLauncher
          userDisplayName="Max Mustermann"
          tenants={[
            {
              tenantId: "t1",
              tenantName: "Nordbau",
              isActive: true,
              isDefault: true,
            },
          ]}
        />
      </ShellAreaProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const account = document.querySelector("[data-simplave-launcher-account]");
    const lastArea = [...document.querySelectorAll("[data-simplave-launcher-area]")].at(-1)!;
    expect(screen.getByTestId("launcher-account-tenant").textContent).toContain("Nordbau");
    expect(screen.getByTestId("launcher-account-user").textContent).toContain("Max Mustermann");
    expect(lastArea.compareDocumentPosition(account!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(document.querySelector("[data-simplave-launcher-settings]")!);
    expect(push).toHaveBeenCalledWith(Routes.settings.overview);
  });
});
