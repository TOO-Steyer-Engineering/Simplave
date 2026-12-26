/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";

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
  useIsMobile: () => false,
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
  useQuery: () => ({ data: [] }),
}));

vi.mock("@/lib/ui/app-toast", () => ({ appToast: { error: vi.fn(), success: vi.fn() } }));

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

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="shell-header">{inset}</div>;
}

describe("MailClient shell header", () => {
  it("sperrt den Shell-Scroll auf dem Desktop, damit Ordner, Liste und Detail getrennt scrollen", () => {
    const { container } = render(
      <div data-shell-content-scroll>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <MailClient
            tenantId="t1"
            initialAccounts={[]}
            initialFolders={[]}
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

  it("setzt keinen eigenen Seitentitel in den MainShellHeader (Sidebar benennt die Seite)", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <MailClient
          tenantId="t1"
          initialAccounts={[]}
          initialFolders={[]}
          initialTags={[]}
          taskContext={null}
          initialMessageId={null}
        />
      </ShellHeaderInsetProvider>,
    );

    // ShellPageTitle rendert seit dem Umbau keine Seitentitel mehr (kein Seiten-H1).
    expect(screen.getByTestId("shell-header").textContent).not.toContain("mail.title");
  });
});
