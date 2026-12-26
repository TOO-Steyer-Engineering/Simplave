/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InternalChatFooterTrigger } from "../InternalChatFooterTrigger";

const setOpenMobile = vi.fn();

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

vi.mock("@/components/ui/sidebar", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/ui/sidebar")>();
  return {
    ...actual,
    useSidebar: () => ({
      isMobile: true,
      setOpenMobile,
      open: true,
      openMobile: true,
      setOpen: vi.fn(),
      state: "expanded" as const,
      toggleSidebar: vi.fn(),
    }),
  };
});

function renderTrigger(
  props: {
    onOpen?: () => void;
    unreadCount?: number;
  } = {},
) {
  const onOpen = props.onOpen ?? vi.fn();
  return render(
    <I18nProvider locale="de" messages={de}>
      <TooltipProvider delay={0}>
        <SidebarProvider>
          <InternalChatFooterTrigger onOpen={onOpen} unreadCount={props.unreadCount ?? 0} />
        </SidebarProvider>
      </TooltipProvider>
    </I18nProvider>,
  );
}

describe("InternalChatFooterTrigger", () => {
  it("rendert den Footer-Button mit openAria", () => {
    renderTrigger();
    expect(screen.getByRole("button", { name: de.dashboard.internalChat.openAria })).toBeTruthy();
  });

  it("zeigt keinen Ungelesen-Punkt bei unreadCount 0", () => {
    renderTrigger({ unreadCount: 0 });
    expect(screen.queryByTestId("internal-chat-unread")).toBeNull();
  });

  it("zeigt Ungelesen-Punkt bei unreadCount > 0", () => {
    renderTrigger({ unreadCount: 3 });
    expect(screen.getByTestId("internal-chat-unread").textContent).toBe("3");
  });

  it("kürzt den Ungelesen-Zähler über 9 auf 9+", () => {
    renderTrigger({ unreadCount: 16 });
    expect(screen.getByTestId("internal-chat-unread").textContent).toBe("9+");
  });

  it("ruft onOpen auf und schließt die mobile Sidebar", () => {
    const onOpen = vi.fn();
    renderTrigger({ onOpen });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(de.dashboard.internalChat.openAria) }));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(setOpenMobile).toHaveBeenCalledWith(false);
  });
});
