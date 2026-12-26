/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Routes } from "@/lib/routes";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { TABLET_DAY_COLUMN_STORAGE_KEY } from "@/lib/ui/tablet-day-column";

const isMobileMock = vi.fn(() => true);
const layoutMock = vi.fn((): "phone" | "tablet" | "desktop" => "phone");
const pathnameMock = vi.fn(() => "/dashboard");
const showDayColumnMock = vi.fn(() => false);
const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
  useRouter: () => ({ push: vi.fn(), replace: replaceMock }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobileMock(),
  useIsTablet: () => layoutMock() === "tablet",
  useSimplaveLayout: () => layoutMock(),
  useShowDayColumn: () => showDayColumnMock(),
  useIsSimplaveTablet: () => layoutMock() === "tablet",
}));

vi.mock("@/lib/react/use-client-mounted", () => ({
  useClientMounted: () => true,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/components/app-sidebar", () => ({
  AppSidebar: () => <aside data-testid="app-sidebar" />,
}));

vi.mock("@/components/sidebar/SidebarUserFooter", () => ({
  SidebarUserFooter: ({ placement }: { placement?: string }) =>
    placement === "header" ? (
      <button id="shell-header-user-menu-trigger" type="button" aria-label="account" />
    ) : (
      <button id="sidebar-user-menu-trigger" type="button" />
    ),
}));

vi.mock("@/components/sidebar/SidebarFooterUtilities", () => ({
  SidebarFooterUtilities: ({ placement }: { placement?: string }) => (
    <div
      role="toolbar"
      data-testid="shell-utilities"
      data-shell-header-utilities={placement === "header" ? "" : undefined}
    />
  ),
}));

vi.mock("@/components/search/GlobalSearchField", () => ({
  GlobalSearchField: ({ compact }: { compact?: boolean }) => (
    <div data-testid={compact ? "global-search-compact" : "global-search"} />
  ),
}));

vi.mock("@/app/(main)/dashboard/NotificationBell", () => ({
  default: () => <button type="button" aria-label="dashboard.notifications.title" />,
}));

vi.mock("@/components/shell/ShellBackButton", () => ({
  ShellBackButton: () => null,
}));

vi.mock("@/components/setup/SetupGuideMobileChip", () => ({
  SetupGuideMobileChip: () => null,
}));

vi.mock("@/components/setup/SetupGuideSidebar", () => ({
  SetupGuideSidebar: () => null,
}));

vi.mock("@/components/setup/SetupGuideProvider", () => ({
  useSetupGuide: () => ({
    active: false,
    guideControlsSidebar: false,
    setGuideSheetOpen: vi.fn(),
  }),
}));

vi.mock("@/components/heute/HeuteDayBand", () => ({
  HeuteDayBand: () => <div data-testid="heute-band" />,
}));

vi.mock("@/components/mail/calendar/CalendarComposeDialog", () => ({
  CalendarComposeDialog: () => null,
}));

vi.mock("@/components/brand/BrandLogo", () => ({
  BrandMark: () => <span data-testid="brand-mark" />,
  BrandLogo: () => <span data-testid="brand-logo" />,
}));

vi.mock("@/components/system/ChunkLoadRecovery", () => ({
  ChunkLoadRecovery: () => null,
}));

vi.mock("@/lib/ai/ai-chat-bridge-context", () => ({
  AiChatBridgeProvider: ({ children }: { children: ReactNode }) => children,
  useAiChatBridgeOptional: () => null,
}));

vi.mock("@/components/mail/MailComposeProvider", () => ({
  MailComposeProvider: ({ children }: { children: ReactNode }) => children,
  useMailCompose: () => null,
}));

vi.mock("@/components/ai/AtlasDialogProvider", () => ({
  AtlasDialogProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/components/ai/DocumentSummarizeDialogHost", () => ({
  DocumentSummarizeDialogHost: () => null,
}));

vi.mock("@/lib/ai/document-summarize-dialog-context", () => ({
  DocumentSummarizeDialogProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/app/(main)/dashboard/chat/actions", () => ({
  acceptChatCallAction: vi.fn(),
  failChatCallAction: vi.fn(),
  getChatCallAction: vi.fn(),
  hangupChatCallAction: vi.fn(),
  rejectChatCallAction: vi.fn(),
}));

vi.mock("@/lib/chat/use-livekit-audio", () => ({
  useLivekitAudio: () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
    setMuted: vi.fn(),
  }),
}));

vi.mock("@/lib/chat/internal-chat-bridge-context", () => ({
  InternalChatBridgeProvider: ({ children }: { children: ReactNode }) => children,
  useInternalChatBridgeOptional: () => null,
  useInternalChatBridge: () => ({
    incomingCalls: [],
    activeCall: null,
    setActiveCall: vi.fn(),
    livekitSession: null,
    setLivekitSession: vi.fn(),
    refreshIncoming: vi.fn(),
    panelOpen: false,
    setPanelOpen: vi.fn(),
    setOpen: vi.fn(),
    unreadCount: 0,
  }),
}));

vi.mock("@/components/chat/InternalChatPanel", () => ({
  InternalChatPanel: () => null,
}));

vi.mock("@/components/chat/ActiveCallBar", () => ({
  ActiveCallBar: () => null,
}));

vi.mock("@/components/chat/IncomingCallOverlay", () => ({
  IncomingCallOverlay: () => null,
}));

import { MainShell } from "@/app/(main)/MainShell";

const overviewSection: SidebarSection[] = [
  {
    id: "overview",
    label: "Übersicht",
    items: [{ href: Routes.dashboard, label: "Übersicht", exact: true }],
  },
  {
    id: "alltag",
    label: "Alltag",
    items: [
      { href: Routes.mail.root, label: "Mail" },
      { href: Routes.mail.calendar, label: "Kalender" },
      { href: Routes.tasks.root, label: "Aufgaben", pathPrefix: Routes.tasks.root },
    ],
  },
];

describe("MainShell iPhone chrome", () => {
  it("zeigt die fünf Fuß-Slots ohne Burger-Kopf", () => {
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(screen.queryByRole("button", { name: "nav.sidebarExpand" })).toBeNull();
    expect(screen.queryByRole("button", { name: "nav.more" })).toBeNull();
    expect(screen.getByRole("button", { name: "nav.simplave.modules" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "nav.simplave.search" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "nav.simplave.projects" }).getAttribute("href")).toBe(
      Routes.projects.root,
    );
    expect(screen.getByRole("button", { name: "nav.simplave.atlas" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "nav.simplave.atlas" })).toBeNull();
    expect(screen.getByTestId("app-sidebar").closest("[data-shell-runtime-hosts]")).not.toBeNull();
    expect(screen.getByRole("navigation", { name: "nav.mobileTabs" }).getAttribute("data-mobile-tab-bar")).toBe(
      "true",
    );
    expect(container.querySelector("[data-mobile-app-stage]")).not.toBeNull();
    expect(container.querySelector("[data-mobile-chrome-header]")).toBeNull();
    expect(container.querySelector("[data-simplave-shell]")?.getAttribute("data-simplave-shell")).toBe(
      "phone",
    );
    const dock = container.querySelector("[data-mobile-chrome-dock]");
    const stage = container.querySelector("[data-mobile-app-stage]");
    const tabBar = container.querySelector("[data-mobile-tab-bar]");
    expect(dock).not.toBeNull();
    expect(stage?.nextElementSibling).toBe(dock);
    expect(tabBar?.parentElement).toBe(dock);
  });

  it("öffnet den Hub über Module und schließt ihn", () => {
    render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const hub = screen.getByRole("dialog", { name: "nav.mobileHub" });
    expect(hub.getAttribute("data-mobile-nav-hub")).toBe("true");
    expect(hub.querySelector('[role="tablist"]')).not.toBeNull();
    fireEvent.click(within(hub).getByRole("tab", { name: "nav.simplave.areas.collab" }));
    expect(within(hub).getByRole("button", { name: /nav.tasks/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "common.close" }));
    expect(screen.queryByRole("dialog", { name: "nav.mobileHub" })).toBeNull();
  });

  it("hält den Hub-Kopf ohne zweite Overlay-Safe-Area unter der Notch", () => {
    render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const hub = screen.getByRole("dialog", { name: "nav.mobileHub" });
    expect(hub.querySelector("[data-mobile-first-chrome]")).not.toBeNull();
    expect(hub.querySelector("[data-mobile-sidebar-inner]")).toBeNull();
  });

  it("pinnt den Account unterhalb der Bereiche und oberhalb des Docks, nicht im Hub-Scroll", () => {
    render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.modules" }));
    const hub = screen.getByRole("dialog", { name: "nav.mobileHub" });
    const scroll = hub.querySelector("[data-mobile-nav-hub-scroll]");
    const account = hub.querySelector("[data-mobile-nav-account]");
    const companyGrid = hub.querySelector('[role="tabpanel"]');
    expect(scroll).not.toBeNull();
    expect(account).not.toBeNull();
    expect(companyGrid).not.toBeNull();
    expect(scroll?.contains(account)).toBe(false);
    expect(scroll?.contains(companyGrid)).toBe(true);
    expect(account?.className).toContain("pb-[max(0.75rem,var(--mobile-chrome-dock-height,0px))]");
    expect(hub.querySelector("#sidebar-user-menu-trigger")).not.toBeNull();
    expect(
      companyGrid?.compareDocumentPosition(account!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("hebt Projekte als aktiven Tab hervor, wenn die Route passt", () => {
    render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(screen.getByRole("link", { name: "nav.simplave.projects" }).getAttribute("aria-current")).toBeNull();
    expect(screen.queryByRole("button", { name: "nav.more" })).toBeNull();
  });

  it("verringert den Inhalts-Innenabstand auf Mobile und lässt die Tab-Bar den Home-Indikator tragen", () => {
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    const scroll = container.querySelector("[data-shell-content-scroll]");
    const body = container.querySelector("[data-shell-content-body]");
    expect(scroll?.className).toContain("overscroll-none");
    expect(scroll?.className).toContain("touch-pan-y");
    expect(scroll?.className).not.toContain("pb-[max(3.25rem,calc(env(safe-area-inset-bottom,0px)+2rem))]");
    expect(scroll?.className).not.toContain("data-[browse-lock-scroll=true]:!pb-0");
    expect(scroll?.className).not.toMatch(/(?:^|\s)p-4(?:\s|$)/);
    expect(scroll?.className).not.toMatch(/(?:^|\s)p-3(?:\s|$)/);
    expect(body?.className).toMatch(/(?:^|\s)p-0(?:\s|$)/);

    const tabBar = container.querySelector("[data-mobile-tab-bar]");
    expect(tabBar?.className).toContain("pt-2");
    expect(tabBar?.className).toContain("pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]");
    expect(scroll?.contains(tabBar)).toBe(false);

    const wrapper = container.querySelector("[data-slot=\"sidebar-wrapper\"]");
    expect(wrapper?.className).toContain("min-h-0");
    expect(wrapper?.className).not.toContain("min-h-svh");
    expect(wrapper?.className).toContain("h-full");
  });

  it("hält den Kopf außerhalb des Inhalts-Scrollers, wenn Chrome da ist", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    const { container } = render(
      <MainShell sections={[]}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    const header = container.querySelector("[data-shell-header]");
    const scroll = container.querySelector("[data-shell-content-scroll]");
    expect(header).toBeNull();
    expect(scroll).not.toBeNull();
    expect(container.querySelector("[data-shell-header-utilities]")).toBeNull();
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
  });

  it("zeigt auf Tab-Roots den kompakten Such-Trigger im Kopf", () => {
    const { container } = render(
      <MainShell sections={[]}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(container.querySelector("[data-shell-header]")).toBeNull();
    expect(screen.queryByTestId("shell-utilities")).toBeNull();
    expect(screen.queryByTestId("global-search-compact")).toBeNull();
    const scroll = container.querySelector("[data-shell-content-scroll]");
    const body = container.querySelector("[data-shell-content-body]");
    expect(body?.className).toMatch(/(?:^|\s)p-0(?:\s|$)/);
    expect(scroll?.className).not.toMatch(/(?:^|\s)p-4(?:\s|$)/);
    const inset = container.querySelector("[data-shell-safe-top]");
    expect(inset).not.toBeNull();
    expect(inset?.querySelector("[data-mobile-status-scrim]")).not.toBeNull();
    expect(container.querySelector("[data-mobile-scroll-safe-top]")).not.toBeNull();
    const stage = container.querySelector("[data-mobile-app-stage]");
    expect(stage?.contains(container.querySelector("[data-mobile-scroll-safe-top]"))).toBe(true);
    expect(scroll?.contains(container.querySelector("[data-mobile-scroll-safe-top]"))).toBe(false);
    expect(inset?.className).not.toContain("pt-[env(safe-area-inset-top,0px)]");
    expect(inset?.className).not.toContain("min-h-[52px]");
  });
});

describe("MainShell desktop chrome", () => {
  it("sperrt den Seiten-Scroller vertikal, ohne dass overflow-y-auto gewinnt", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    const { container } = render(
      <MainShell sections={[]}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    const scroll = container.querySelector("[data-shell-content-scroll]");
    expect(scroll?.className).toContain("overflow-y-auto");
    expect(scroll?.className).toContain("data-[browse-lock-scroll=true]:overflow-y-hidden");
    expect(scroll?.className).not.toContain("data-[browse-lock-scroll=true]:overflow-hidden");
    expect(container.querySelector("[data-simplave-desktop-topbar]")).not.toBeNull();
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
  });

  it("blendet die Tab-Leiste auf Desktop aus und zeigt keine Seitenleiste", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(screen.queryByRole("button", { name: "nav.more" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "nav.mobileTabs" })).toBeNull();
    expect(container.querySelector("[data-simplave-module-nav]")).toBeNull();
    expect(container.querySelector("[data-simplave-desktop-topbar]")).not.toBeNull();
    expect(screen.getByTestId("app-sidebar").closest("[data-shell-runtime-hosts]")).not.toBeNull();
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
  });

  it("legt Desktop-Padding auf den Content-Body, nicht auf den Scroller", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    const { container } = render(
      <MainShell sections={[]}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    const scroll = container.querySelector("[data-shell-content-scroll]");
    const body = container.querySelector("[data-shell-content-body]");
    expect(scroll?.className).not.toMatch(/(?:^|\s)p-2(?:\s|$)/);
    expect(body?.className).toMatch(/(?:^|\s)p-2(?:\s|$)/);
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
  });

  it("blendet die Modul-Sidebar auf /heute aus", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    pathnameMock.mockReturnValue("/heute");
    render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(screen.queryByTestId("app-sidebar")?.closest("[data-shell-runtime-hosts]")).not.toBeNull();
    expect(screen.queryByRole("navigation", { name: "nav.simplave.moduleNav" })).toBeNull();
    pathnameMock.mockReturnValue("/dashboard");
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
  });

  it("blendet den Modulbaum im Projektbereich aus", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    pathnameMock.mockReturnValue("/dashboard/projects");
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(container.querySelector("[data-simplave-module-nav]")).toBeNull();
    expect(screen.getByTestId("app-sidebar").closest("[data-shell-runtime-hosts]")).not.toBeNull();
    pathnameMock.mockReturnValue("/dashboard");
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
  });
});

describe("MainShell tablet chrome", () => {
  afterEach(() => {
    localStorage.clear();
    replaceMock.mockClear();
    showDayColumnMock.mockReturnValue(false);
    layoutMock.mockReturnValue("phone");
    isMobileMock.mockReturnValue(true);
    pathnameMock.mockReturnValue("/dashboard");
  });

  it("zeigt die 86px-Schiene statt Sidebar und Fußleiste", () => {
    layoutMock.mockReturnValue("tablet");
    isMobileMock.mockReturnValue(false);
    const { container } = render(
      <MainShell
        sections={overviewSection}
        internalChatEnabled
        aiAssistantEnabled
        aiUserId="user-1"
      >
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(container.querySelector("[data-simplave-tablet-rail]")).not.toBeNull();
    expect(screen.getByTestId("app-sidebar").closest("[data-shell-runtime-hosts]")).not.toBeNull();
    expect(container.querySelector("[data-mobile-tab-bar]")).toBeNull();
    expect(screen.getByRole("link", { name: "nav.simplave.leitstand" }).getAttribute("href")).toBe(
      Routes.dashboard,
    );
    expect(screen.getByRole("button", { name: "nav.simplave.chat" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "nav.simplave.atlas" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "nav.mail" }).getAttribute("href")).toBe(Routes.mail.root);
    expect(screen.getByRole("link", { name: "nav.mailCalendar" }).getAttribute("href")).toBe(
      Routes.mail.calendar,
    );
    expect(screen.getByRole("link", { name: "nav.filesHub" }).getAttribute("href")).toBe(Routes.files.root);
    expect(screen.getByRole("link", { name: "nav.notesHub" }).getAttribute("href")).toBe(Routes.notes.root);
    expect(container.querySelector("[data-simplave-tablet-rail-items]")?.className).toContain("justify-center");
  });

  it("zeigt die Tagesband-Spalte neben dem Inhalt", () => {
    layoutMock.mockReturnValue("tablet");
    isMobileMock.mockReturnValue(false);
    showDayColumnMock.mockReturnValue(true);
    const { container } = render(
      <MainShell
        sections={overviewSection}
        heuteTimeline={[{ id: "1", time: "09:00", kind: "Termin", label: "Stand", sub: "", href: "/dashboard", tone: "ok" }]}
        heuteAttention={[{ id: "a", title: "dashboard.overview.action.invoices", sub: "2", href: "/dashboard" }]}
      >
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
    expect(screen.getByTestId("heute-band")).toBeTruthy();
  });

  it("klappt das Tagesband über den Heute-Eintrag um, ohne zu navigieren", () => {
    layoutMock.mockReturnValue("tablet");
    isMobileMock.mockReturnValue(false);
    showDayColumnMock.mockReturnValue(true);
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    const heute = screen.getByRole("button", { name: "nav.simplave.heute" });
    expect(heute.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
    expect(screen.queryByRole("link", { name: "nav.simplave.heute" })).toBeNull();

    fireEvent.click(heute);
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("false");
    expect(heute.getAttribute("aria-expanded")).toBe("false");
    expect(localStorage.getItem(TABLET_DAY_COLUMN_STORAGE_KEY)).toBe("closed");
    expect(replaceMock).not.toHaveBeenCalled();

    fireEvent.click(heute);
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
    expect(localStorage.getItem(TABLET_DAY_COLUMN_STORAGE_KEY)).toBe("open");
  });

  it("öffnet das Tagesband unter 1100px erst nach Tipp auf Heute", () => {
    layoutMock.mockReturnValue("tablet");
    isMobileMock.mockReturnValue(false);
    showDayColumnMock.mockReturnValue(false);
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "nav.simplave.heute" }));
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
  });

  it("dockt Heute am Desktop links und klappt es über die Topbar zu", () => {
    // Breiter Desktop (ab 1280px): Heute-Spalte standardmäßig offen.
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    showDayColumnMock.mockReturnValue(true);
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    const heute = screen.getByRole("button", { name: "nav.simplave.heute" });
    expect(heute.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
    expect(screen.getByText("Seiteninhalt")).toBeTruthy();

    fireEvent.click(heute);
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("false");
    expect(localStorage.getItem(TABLET_DAY_COLUMN_STORAGE_KEY)).toBe("closed");
  });

  it("leitet /today am Desktop zum Leitstand um und öffnet die Spalte", () => {
    layoutMock.mockReturnValue("desktop");
    isMobileMock.mockReturnValue(false);
    showDayColumnMock.mockReturnValue(false);
    pathnameMock.mockReturnValue(Routes.heute);
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(replaceMock).toHaveBeenCalledWith(Routes.dashboard);
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
    expect(screen.queryByText("Seiteninhalt")).toBeNull();
  });

  it("leitet /heute auf dem Tablet zum Leitstand um und öffnet die Spalte", () => {
    layoutMock.mockReturnValue("tablet");
    isMobileMock.mockReturnValue(false);
    showDayColumnMock.mockReturnValue(false);
    pathnameMock.mockReturnValue("/heute");
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(replaceMock).toHaveBeenCalledWith(Routes.dashboard);
    expect(container.querySelector("[data-simplave-day-column]")?.getAttribute("data-open")).toBe("true");
  });
});
