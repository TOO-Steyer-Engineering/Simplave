/** @vitest-environment jsdom */

import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MailAccount } from "@/lib/mail/types";
import { LIVE_NOTIFICATION_SYNC_EVENT } from "@/lib/notifications/live-notification-diff";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/mail/calendar",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => true,
  useMaxWidth: () => false,
  useElementWidthBelow: () => false,
}));

vi.mock("@/lib/ui/use-lock-shell-scroll", () => ({
  useLockShellScroll: vi.fn(),
}));

vi.mock("@/components/shell/ShellPageTitle", () => ({
  ShellPageTitle: () => null,
}));

vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ResizablePanel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ResizableHandle: () => null,
}));

vi.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("../calendar/CalendarNav", () => ({ CalendarNav: () => null }));
vi.mock("../calendar/CalendarEventList", () => ({ CalendarEventList: () => null }));
vi.mock("../calendar/CalendarEventDetail", () => ({ CalendarEventDetail: () => null }));
vi.mock("../calendar/CalendarComposeDialog", () => ({ CalendarComposeDialog: () => null }));

import { MailCalendarClient } from "../MailCalendarClient";

const ACCOUNT: MailAccount = {
  id: "acc-1",
  kind: "personal",
  provider: "imap_smtp",
  display_name: "Kalender",
  email_address: "a@example.com",
  sync_enabled: true,
  sync_mode: "polling",
  status: "active",
  last_error: null,
  last_sync_at: null,
};

function calendarListFetches() {
  return vi.mocked(global.fetch).mock.calls.filter((call) => String(call[0]).includes("/api/calendar/events?"));
}

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe("MailCalendarClient poll", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ events: [] }), { status: 200 })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("refetches calendar events every 30s", async () => {
    render(<MailCalendarClient accounts={[ACCOUNT]} />);
    await flushMicrotasks();

    const initialFetches = calendarListFetches().length;
    expect(initialFetches).toBeGreaterThan(0);

    await act(async () => {
      vi.advanceTimersByTime(30_000);
      await Promise.resolve();
    });

    expect(calendarListFetches()).toHaveLength(initialFetches + 1);
  });

  it("refetches calendar events on LIVE_NOTIFICATION_SYNC_EVENT", async () => {
    render(<MailCalendarClient accounts={[ACCOUNT]} />);
    await flushMicrotasks();

    const initialFetches = calendarListFetches().length;
    expect(initialFetches).toBeGreaterThan(0);

    await act(async () => {
      window.dispatchEvent(new Event(LIVE_NOTIFICATION_SYNC_EVENT));
      await Promise.resolve();
    });

    expect(calendarListFetches()).toHaveLength(initialFetches + 1);
  });
});
