/** @vitest-environment jsdom */

import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import type { MailAccount, MailFolder } from "@/lib/mail/types";

let isMobile = true;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
  useMaxWidth: () => false,
  useElementWidthBelow: () => false,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: vi.fn(),
    setQueryData: vi.fn(),
    getQueryData: vi.fn(),
    getQueriesData: vi.fn(() => []),
    setQueriesData: vi.fn(),
    cancelQueries: vi.fn(async () => undefined),
  }),
  useInfiniteQuery: () => ({
    data: { pages: [] },
    isLoading: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    fetchNextPage: vi.fn(),
  }),
  useQuery: ({ initialData }: { initialData?: unknown }) => ({ data: initialData ?? [] }),
}));

vi.mock("@/lib/ui/app-toast", () => ({ appToast: { error: vi.fn(), success: vi.fn() } }));

vi.mock("@/lib/mail/mail-api.client", () => ({
  MAIL_LIST_PAGE_SIZE: 50,
  createMailTag: vi.fn(),
  deleteMailMessage: vi.fn(),
  deleteMailTag: vi.fn(),
  fetchMailMessageFolderId: vi.fn(async () => null),
  fetchMailMessagesPage: vi.fn(async () => ({ messages: [] })),
  fetchMailFolders: vi.fn(async () => []),
  fetchMailTags: vi.fn(async () => []),
  fetchUnsentMessages: vi.fn(async () => []),
  actOnUnsentMessage: vi.fn(),
  markMailFolderRead: vi.fn(),
  patchMailMessage: vi.fn(),
  syncMailAccountNow: vi.fn(async () => undefined),
}));

vi.mock("@/components/mail/ComposeDialog", () => ({
  ComposeDialog: () => null,
}));
vi.mock("@/components/mail/MailboxNav", () => ({
  MailboxNav: () => <nav data-testid="mail-folder-nav">folders</nav>,
}));
vi.mock("@/components/mail/MessageList", () => ({
  MessageList: () => <div data-testid="mail-message-list">inbox list</div>,
}));
vi.mock("@/components/mail/MessageView", () => ({
  MessageView: () => <div data-testid="mail-message-view">thread</div>,
}));
vi.mock("@/components/mail/MailTaskDialog", () => ({
  MailTaskDialog: () => null,
}));

import { MailClient } from "../MailClient";

const ACCOUNT: MailAccount = {
  id: "acc-1",
  kind: "personal",
  provider: "imap_smtp",
  display_name: "Postfach",
  email_address: "a@example.com",
  sync_enabled: true,
  sync_mode: "polling",
  status: "active",
  last_error: null,
  last_sync_at: null,
};

const INBOX: MailFolder = {
  id: "folder-inbox",
  account_id: "acc-1",
  parent_id: null,
  role: "inbox",
  name: "Inbox",
  unread_count: 0,
  total_count: 0,
  is_selectable: true,
};

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="shell-header">{inset}</div>;
}

function renderMail() {
  return render(
    <ShellHeaderInsetProvider>
      <HeaderSlot />
      <MailClient
        tenantId="t1"
        initialAccounts={[ACCOUNT]}
        initialFolders={[INBOX]}
        initialTags={[]}
        taskContext={null}
        initialMessageId={null}
      />
    </ShellHeaderInsetProvider>,
  );
}

beforeEach(() => {
  isMobile = true;
});

describe("MailClient: Mobile Split-Pane", () => {
  it("zeigt die Inbox-Liste als ersten Screen, nicht den Thread", () => {
    renderMail();

    expect(screen.getByTestId("mail-message-list")).toBeTruthy();
    expect(screen.queryByTestId("mail-message-view")).toBeNull();
    // Ordner-Nav liegt im Sheet, nicht als dritte Desktop-Spalte.
    expect(screen.queryByTestId("mail-folder-nav")).toBeNull();
    expect(document.querySelector(".max-h-\\[100dvh\\]")).toBeNull();
  });

  it("legt Neue E-Mail nicht mehr als Listen-Chrome-Button an", () => {
    renderMail();

    const folders = screen.getByRole("button", { name: "mail.title" });
    expect(folders.className).toContain("h-[32px]");
    expect(folders.className).toContain("rounded-md");
    expect(folders.className).not.toContain("h-[44px]");

    const src = readFileSync(resolve(__dirname, "../MailClient.tsx"), "utf8");
    expect(src).toContain("MOBILE_CHROME_ICON_CLASS");
    expect(src).not.toContain("Edit05");
    expect(src).toContain("justify-start");
    expect(src).not.toContain("grid-cols-[36px_minmax(0,1fr)_36px]");
  });

  it("füllt den Bildschirm ohne Kartenrahmen und ohne 52px-Leerbalken", () => {
    const src = readFileSync(resolve(__dirname, "../MailClient.tsx"), "utf8");
    expect(src).toContain("rounded-none border-0");
    expect(src).not.toContain("min-h-[52px]");
  });

  it("schließt Neue E-Mail per Abbrechen statt per schwebendem X", () => {
    const src = readFileSync(resolve(__dirname, "../ComposeDialog.tsx"), "utf8");
    expect(src).toContain("showCloseButton={!isMobile}");
    expect(src).toContain('t("common.cancel")');
  });

  it("sperrt den äußeren Shell-Scroll, damit nur die Inbox-Liste scrollt", () => {
    const { container } = render(
      <div data-shell-content-scroll>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <MailClient
            tenantId="t1"
            initialAccounts={[ACCOUNT]}
            initialFolders={[INBOX]}
            initialTags={[]}
            taskContext={null}
            initialMessageId={null}
          />
        </ShellHeaderInsetProvider>
      </div>,
    );

    expect(
      container.querySelector("[data-shell-content-scroll]")?.getAttribute("data-browse-lock-scroll"),
    ).toBe("true");
  });
});

describe("MailCalendarClient mobile taps", () => {
  it("nutzt Pixel-44 für Tag/Woche/Monat statt rem-h-11", () => {
    const src = readFileSync(resolve(__dirname, "../MailCalendarClient.tsx"), "utf8");
    expect(src).toContain("MOBILE_TAP_SECONDARY_ROW_CLASS");
    expect(src).toContain("rounded-none");
    expect(src).toContain("MOBILE_CHROME_ICON_CLASS");
    expect(src).toContain("touch-none");
    expect(src).not.toContain("min-h-11");
    expect(src).not.toContain("grid-cols-[36px_minmax(0,1fr)_36px]");
  });
});

describe("MessageList mobile filter chips", () => {
  it("hält Filter-Chips in einer horizontalen Scroll-Zeile", () => {
    const src = readFileSync(resolve(__dirname, "../MessageList.tsx"), "utf8");
    expect(src).toContain("mail-filter-chips");
    expect(src).toContain("flex-nowrap");
    expect(src).toContain("overflow-x-auto");
    expect(src).toContain("h-7 shrink-0");
    expect(src).not.toContain("MOBILE_TAP_SECONDARY_ROW_CLASS");
  });

  it("öffnet das Status-Menü per Wisch und unterbindet Long-Press-Markierung", () => {
    const src = readFileSync(resolve(__dirname, "../MessageList.tsx"), "utf8");
    expect(src).toContain("swipeOpensMenu");
  });
});
