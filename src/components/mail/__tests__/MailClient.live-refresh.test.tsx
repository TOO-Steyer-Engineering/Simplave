/** @vitest-environment jsdom */

import React from "react";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShellHeaderInsetProvider } from "@/components/shell/ShellHeaderInset";
import type { MailAccount, MailFolder } from "@/lib/mail/types";
import { LIVE_NOTIFICATION_SYNC_EVENT } from "@/lib/notifications/live-notification-diff";

const { invalidateQueries, syncMailAccountNow } = vi.hoisted(() => ({
  invalidateQueries: vi.fn(),
  syncMailAccountNow: vi.fn(async () => undefined),
}));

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
  useIsMobile: () => true,
  useMaxWidth: () => false,
  useElementWidthBelow: () => false,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries,
    setQueryData: vi.fn(),
    getQueryData: vi.fn(),
    getQueriesData: vi.fn(() => []),
    setQueriesData: vi.fn(),
    cancelQueries: vi.fn(async () => undefined),
  }),
  useInfiniteQuery: () => ({
    data: { pages: [] },
    isLoading: false,
    isFetching: false,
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
  syncMailAccountNow,
}));

vi.mock("@/components/mail/ComposeDialog", () => ({
  ComposeDialog: () => null,
}));
vi.mock("@/components/mail/MailboxNav", () => ({
  MailboxNav: () => null,
}));
vi.mock("@/components/mail/MessageList", () => ({
  MessageList: () => null,
}));
vi.mock("@/components/mail/MessageView", () => ({
  MessageView: () => null,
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

function renderMail() {
  return render(
    <ShellHeaderInsetProvider>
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

function mailMessagesInvalidateCalls() {
  return invalidateQueries.mock.calls.filter((call) => {
    const key = call[0]?.queryKey;
    return Array.isArray(key) && key[0] === "mail" && key[2] === "messages";
  });
}

describe("MailClient live refresh", () => {
  beforeEach(() => {
    invalidateQueries.mockClear();
    syncMailAccountNow.mockClear();
    syncMailAccountNow.mockResolvedValue(undefined);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("invalidates message lists on mount without waiting for background sync", () => {
    syncMailAccountNow.mockImplementation(() => new Promise(() => {}));

    renderMail();

    expect(mailMessagesInvalidateCalls().length).toBeGreaterThan(0);
    expect(mailMessagesInvalidateCalls()[0][0]).toEqual(
      expect.objectContaining({
        queryKey: ["mail", "t1", "messages"],
      }),
    );

    invalidateQueries.mockClear();
    vi.advanceTimersByTime(1500);
    expect(mailMessagesInvalidateCalls().length).toBe(0);
  });

  it("invalidates message lists on LIVE_NOTIFICATION_SYNC_EVENT", () => {
    renderMail();
    invalidateQueries.mockClear();

    window.dispatchEvent(new Event(LIVE_NOTIFICATION_SYNC_EVENT));

    expect(mailMessagesInvalidateCalls().length).toBeGreaterThan(0);
    expect(mailMessagesInvalidateCalls()[0][0]).toEqual(
      expect.objectContaining({
        queryKey: ["mail", "t1", "messages"],
      }),
    );
  });

  it("startet keinen minuetlichen Graph-sync-now fuer alle Konten", () => {
    renderMail();
    syncMailAccountNow.mockClear();
    vi.advanceTimersByTime(60_000);
    expect(syncMailAccountNow).not.toHaveBeenCalled();
  });
});
