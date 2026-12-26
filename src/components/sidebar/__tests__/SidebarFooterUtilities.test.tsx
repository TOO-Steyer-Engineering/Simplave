/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NotificationDialogProvider } from "@/lib/notifications/notification-dialog-context";
import { TimeTrackingPunchDialogProvider } from "@/lib/self-service/time-tracking-punch-dialog-context";
import { SidebarFooterUtilities } from "../SidebarFooterUtilities";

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

function renderUtilities(
  props: {
    aiAssistantEnabled?: boolean;
    aiUserId?: string;
    onOpenAiChat?: () => void;
    internalChatEnabled?: boolean;
    onOpenInternalChat?: () => void;
    unreadChatCount?: number;
    showPunchClock?: boolean;
    placement?: "footer" | "header";
  } = {},
  employeeId: string | null = "emp-1",
) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <TooltipProvider delay={0}>
        <SidebarProvider>
          <NotificationDialogProvider>
            <TimeTrackingPunchDialogProvider employeeId={employeeId}>
              <SidebarFooterUtilities {...props} />
            </TimeTrackingPunchDialogProvider>
          </NotificationDialogProvider>
        </SidebarProvider>
      </TooltipProvider>
    </I18nProvider>,
  );
}

describe("SidebarFooterUtilities", () => {
  it("zeigt Glocke und Atlas als beschriftete Zeilen, wenn Atlas aktiv ist", () => {
    renderUtilities({
      aiAssistantEnabled: true,
      aiUserId: "user-1",
      onOpenAiChat: vi.fn(),
    });

    expect(screen.getByRole("toolbar")).toBeTruthy();
    expect(screen.getByRole("button", { name: de.dashboard.notifications.title })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.dashboard.aiAssistant.chat.openAria })).toBeTruthy();
    expect(screen.getByText(de.dashboard.notifications.title)).toBeTruthy();
    expect(screen.getByText(de.dashboard.aiAssistant.chat.navLabel)).toBeTruthy();
  });

  it("lässt Atlas weg, wenn der Assistent aus ist", () => {
    renderUtilities({ aiAssistantEnabled: false });

    expect(screen.getByRole("button", { name: de.dashboard.notifications.title })).toBeTruthy();
    expect(screen.queryByRole("button", { name: de.dashboard.aiAssistant.chat.openAria })).toBeNull();
  });

  it("setzt Chat zwischen Atlas und Stempeluhr in der Reihenfolge Glocke · Atlas · Chat · Stempeluhr", () => {
    renderUtilities({
      aiAssistantEnabled: true,
      aiUserId: "user-1",
      onOpenAiChat: vi.fn(),
      internalChatEnabled: true,
      onOpenInternalChat: vi.fn(),
      showPunchClock: true,
    });

    const buttons = screen.getAllByRole("button");
    expect(buttons[0].getAttribute("aria-label")).toBe(de.dashboard.notifications.title);
    expect(buttons[1].getAttribute("aria-label")).toBe(de.dashboard.aiAssistant.chat.openAria);
    expect(buttons[2].getAttribute("aria-label")).toBe(de.dashboard.internalChat.openAria);
    expect(buttons[3].getAttribute("aria-label")).toBe(de.selfService.punch.title);
    for (const button of buttons) {
      expect(button.className).toContain("rounded-md");
      expect(button.className).toContain("border-transparent");
      expect(button.className).toContain("hover:bg-sidebar-accent");
    }
    expect(screen.getByRole("toolbar").getAttribute("aria-label")).toBe(
      `${de.dashboard.notifications.title} · ${de.dashboard.aiAssistant.chat.navLabel} · ${de.dashboard.internalChat.navLabel} · ${de.selfService.punch.title}`,
    );
    expect(screen.getByRole("toolbar").className).toContain("flex-col");
    expect(screen.getByRole("toolbar").hasAttribute("data-shell-header-utilities")).toBe(false);
    expect(screen.getByText(de.dashboard.internalChat.navLabel)).toBeTruthy();
    expect(screen.getByText(de.selfService.punch.title)).toBeTruthy();
  });

  it("lässt den Chat-Button weg, wenn internalChatEnabled aus ist", () => {
    renderUtilities({
      aiAssistantEnabled: true,
      aiUserId: "user-1",
      onOpenAiChat: vi.fn(),
      internalChatEnabled: false,
      onOpenInternalChat: vi.fn(),
    });

    expect(screen.queryByRole("button", { name: de.dashboard.internalChat.openAria })).toBeNull();
  });

  it("lässt die Stempeluhr weg, wenn kein Profil verknüpft ist", () => {
    renderUtilities({ showPunchClock: false }, null);

    expect(screen.queryByRole("button", { name: de.selfService.punch.title })).toBeNull();
  });

  it("verdrahtet Hover-Tooltips an den Icon-Buttons", () => {
    renderUtilities({
      aiAssistantEnabled: true,
      aiUserId: "user-1",
      onOpenAiChat: vi.fn(),
    });

    const bell = screen.getByRole("button", { name: de.dashboard.notifications.title });
    const atlas = screen.getByRole("button", { name: de.dashboard.aiAssistant.chat.openAria });
    expect(bell.hasAttribute("data-base-ui-tooltip-trigger")).toBe(true);
    expect(atlas.hasAttribute("data-base-ui-tooltip-trigger")).toBe(true);
  });
});
