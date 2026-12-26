/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Routes } from "@/lib/routes";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

const isMobileMock = vi.fn(() => false);

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobileMock(),
  useIsTablet: () => false,
  useSimplaveLayout: () => (isMobileMock() ? "phone" : "desktop"),
  useShowDayColumn: () => false,
  useIsSimplaveTablet: () => false,
}));

vi.mock("@/lib/react/use-client-mounted", () => ({
  useClientMounted: () => true,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/lib/search/global-search-client", () => ({
  fetchGlobalSearch: vi.fn(async () => ({ ok: true, groups: [] })),
  fetchGlobalSearchSuggestions: vi.fn(async () => ({ ok: true, groups: [] })),
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { error: vi.fn() },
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

vi.mock("@/app/(main)/dashboard/MfaReminderBanner", () => ({
  MfaReminderBanner: () => null,
}));

vi.mock("@/components/system/ChunkLoadRecovery", () => ({
  ChunkLoadRecovery: () => null,
}));

vi.mock("@/lib/ai/ai-chat-bridge-context", () => ({
  AiChatBridgeProvider: ({ children }: { children: ReactNode }) => children,
  useAiChatBridgeOptional: () => null,
}));

vi.mock("@/components/mail/calendar/CalendarComposeDialog", () => ({
  CalendarComposeDialog: () => null,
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

vi.mock("@/components/heute/HeuteDayBand", () => ({
  HeuteDayBand: () => <div data-testid="heute-band" />,
}));

import { MainShell } from "@/app/(main)/MainShell";

const overviewSection: SidebarSection[] = [
  {
    id: "overview",
    label: "Übersicht",
    items: [{ href: Routes.dashboard, label: "Übersicht", exact: true }],
  },
];

describe("MainShell global search header", () => {
  it("hat keine globale Kopfzeile; Suche sitzt in der Sidebar", () => {
    isMobileMock.mockReturnValue(false);
    const { container } = render(
      <MainShell sections={overviewSection}>
        <div>Seiteninhalt</div>
      </MainShell>,
    );

    expect(container.querySelector("[data-shell-header]")).toBeNull();
    expect(container.querySelector("[data-shell-content-scroll]")).not.toBeNull();
    expect(screen.getByTestId("app-sidebar")).toBeTruthy();
  });
});
