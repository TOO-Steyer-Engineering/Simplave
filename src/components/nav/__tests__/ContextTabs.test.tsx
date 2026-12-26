/** @vitest-environment jsdom */

import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONTEXT_TABS_SCROLL_SLOT,
  ContextTabs,
  SHELL_CONTEXT_TABS_ORDER,
  useContextTabParam,
} from "../ContextTabs";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, refresh: vi.fn() }),
  usePathname: () => "/dashboard/projects/p1",
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("ContextTabs", () => {
  it("zeigt Labels und meldet Wechsel", () => {
    const onTabChange = vi.fn();
    render(
      <ContextTabs
        tabs={[
          { id: "overview", label: "Übersicht" },
          { id: "aufgaben", label: "Aufgaben" },
        ]}
        activeTab="overview"
        onTabChange={onTabChange}
      />,
    );
    const active = screen.getByRole("button", { name: "Übersicht" });
    expect(active.hasAttribute("data-active")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Aufgaben" }));
    expect(onTabChange).toHaveBeenCalledWith("aufgaben");
  });

  it("liegt im Subheader-Tab-Chrome-Track", () => {
    function HeaderSlot() {
      const inset = useShellHeaderInsetRender();
      return <div data-testid="subheader">{inset}</div>;
    }

    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ContextTabs
          placement="shell"
          tabs={[
            { id: "pipeline", label: "Pipeline" },
            { id: "leads", label: "Leads" },
          ]}
          activeTab="pipeline"
          onTabChange={vi.fn()}
        />
      </ShellHeaderInsetProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const navList = subheader.querySelector("[data-shell-tab-nav-list]");
    expect(navList).not.toBeNull();
    expect(subheader.querySelector("[data-shell-tab-chrome]")).not.toBeNull();
    expect(SHELL_CONTEXT_TABS_ORDER).toBeLessThanOrEqual(-15);
  });

  it("Shell-Tabbar: transparenter Track, aktiver Tab Sekundärkontrast, Text näher am Schwarz", () => {
    function HeaderSlot() {
      const inset = useShellHeaderInsetRender();
      return <div data-testid="subheader">{inset}</div>;
    }

    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ContextTabs
          placement="shell"
          tabs={[
            { id: "pipeline", label: "Pipeline" },
            { id: "leads", label: "Leads" },
          ]}
          activeTab="pipeline"
          onTabChange={vi.fn()}
        />
      </ShellHeaderInsetProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const chrome = subheader.querySelector("[data-shell-tab-chrome]");
    expect(chrome).not.toBeNull();
    expect(chrome!.className).toMatch(/\bmax-h-7\b/);
    expect(chrome!.className).toMatch(/\bflex-nowrap\b/);
    expect(chrome!.className).not.toMatch(/\bself-stretch\b/);
    expect(chrome!.className).toMatch(/\bbg-transparent\b/);
    expect(chrome!.className).toMatch(/\bgap-1\.5\b/);

    const navList = subheader.querySelector("[data-shell-tab-nav-list]");
    expect(navList).not.toBeNull();
    expect(navList!.className).toMatch(/\bflex-nowrap\b/);
    expect(navList!.className).toMatch(/\bbg-transparent\b/);
    expect(navList!.className).toMatch(/\bp-0\b/);
    expect(navList!.className).toMatch(/\bgap-1\.5\b/);
    expect(navList!.className).toMatch(/\btext-foreground\b/);
    expect(navList!.className).not.toMatch(/\btext-muted-foreground\b/);

    const active = screen.getByRole("button", { name: "Pipeline" });
    const inactive = screen.getByRole("button", { name: "Leads" });
    expect(active.className).toContain("theme-brand-secondary");
    expect(active.className).toMatch(/\btext-sm\b/);
    expect(active.className).toMatch(/\bfont-medium\b/);
    expect(active.className).toMatch(/\bpx-2\.5\b/);
    expect(active.className).toMatch(/\bh-7\b/);
    expect(active.className).toMatch(/\brounded-lg\b/);
    expect(active.className).toMatch(/\btext-foreground\b/);
    expect(inactive.className).toMatch(/\btext-foreground\b/);
    expect(inactive.className).toMatch(/\bpx-2\.5\b/);
    expect(inactive.className).toMatch(/\brounded-lg\b/);
    expect(inactive.className).not.toMatch(/text-foreground\/60/);
  });

  it("wrappt die Nav-Liste in horizontalem Scroll-Container", () => {
    const { container } = render(
      <ContextTabs
        tabs={[
          { id: "overview", label: "Übersicht" },
          { id: "aufgaben", label: "Aufgaben" },
        ]}
        activeTab="overview"
        onTabChange={vi.fn()}
      />,
    );
    const scroll = container.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    );
    expect(scroll).not.toBeNull();
    expect(scroll?.querySelector("[data-shell-tab-nav-list]")).not.toBeNull();
  });

  it("markiert den Scroll-Container mit Slot, damit die globale Scrollbar unsichtbar bleibt", () => {
    const { container } = render(
      <ContextTabs
        tabs={[
          { id: "overview", label: "Übersicht" },
          { id: "aufgaben", label: "Aufgaben" },
        ]}
        activeTab="overview"
        onTabChange={vi.fn()}
      />,
    );
    const scroll = container.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    );
    expect(scroll).not.toBeNull();
    expect(scroll?.className).toContain("overflow-x-auto");
    expect(scroll?.querySelector("[data-shell-tab-nav-list]")).not.toBeNull();
  });

  it("nutzt denselben unsichtbaren Scroll-Slot im Shell-Subheader", () => {
    function HeaderSlot() {
      const inset = useShellHeaderInsetRender();
      return <div data-testid="subheader">{inset}</div>;
    }

    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ContextTabs
          placement="shell"
          tabs={[
            { id: "pipeline", label: "Pipeline" },
            { id: "leads", label: "Leads" },
          ]}
          activeTab="pipeline"
          onTabChange={vi.fn()}
        />
      </ShellHeaderInsetProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    const scroll = subheader.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    );
    expect(scroll).not.toBeNull();
    expect(scroll?.className).toContain("overflow-x-auto");
    expect(scroll?.querySelector("[data-shell-tab-nav-list]")).not.toBeNull();
  });

  it("öffnet Cluster per Hover-Dropdown und wählt Unterpunkt", () => {
    const onTabChange = vi.fn();
    render(
      <ContextTabs
        tabs={[
          {
            id: "akquise",
            label: "Akquise",
            children: [
              { id: "pipeline", label: "Pipeline" },
              { id: "leads", label: "Leads" },
            ],
          },
        ]}
        activeTab="pipeline"
        onTabChange={onTabChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pipeline" }));
    fireEvent.click(screen.getByRole("button", { name: "Leads" }));
    expect(onTabChange).toHaveBeenCalledWith("leads");
  });
});

describe("useContextTabParam", () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSearchParams = new URLSearchParams();
  });

  it("liest tab aus searchParams und schreibt bei setTab", () => {
    mockSearchParams = new URLSearchParams("tab=aufgaben&foo=bar");

    const { result } = renderHook(() =>
      useContextTabParam(["overview", "aufgaben"], "overview"),
    );

    expect(result.current.tab).toBe("aufgaben");

    act(() => {
      result.current.setTab("overview");
    });

    expect(mockReplace).toHaveBeenCalledWith(
      "/dashboard/projects/p1?tab=overview&foo=bar",
    );
  });

  it("fällt auf fallback zurück bei ungültigem tab", () => {
    mockSearchParams = new URLSearchParams("tab=nope");

    const { result } = renderHook(() =>
      useContextTabParam(["overview", "aufgaben"], "overview"),
    );

    expect(result.current.tab).toBe("overview");
  });
});
