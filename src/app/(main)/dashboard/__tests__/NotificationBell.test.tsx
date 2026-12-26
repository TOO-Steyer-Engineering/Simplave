/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NotificationDialogProvider } from "@/lib/notifications/notification-dialog-context";
import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import { OPEN_CHAT_EVENT } from "@/lib/notifications/live-notification-diff";
import NotificationBell from "../NotificationBell";

const openSupportTicket = vi.fn();

vi.mock("@/lib/support/support-ticket-dialog-context", () => ({
  useOpenSupportTicket: () => openSupportTicket,
}));

type Row = {
  id: string;
  category: string;
  title: string;
  body: string | null;
  link: string | null;
  source_type: string | null;
  source_id: string | null;
  is_read: boolean;
  is_archived?: boolean;
  tenant_id: string;
  created_at: string;
};

const inCalls: string[][] = [];

let activeRows: Row[] = [];
let archivedRows: Row[] = [];
let unreadTotal = 0;
let unreadOther = 0;

vi.mock("@/lib/database/browser", () => ({
  hasBrowserDatabaseConfig: () => true,
  createClient: () => ({
    from() {
      const ops: Array<{ op: string; args: unknown[] }> = [];
      const builder: Record<string, unknown> = {};
      const chain = (op: string) => (...args: unknown[]) => {
        ops.push({ op, args });
        return builder;
      };
      builder.select = chain("select");
      builder.eq = chain("eq");
      builder.neq = chain("neq");
      builder.order = chain("order");
      builder.limit = chain("limit");
      builder.update = chain("update");
      builder.delete = chain("delete");
      builder.in = (col: string, ids: string[]) => {
        ops.push({ op: "in", args: [col, ids] });
        inCalls.push(ids);
        return builder;
      };
      builder.then = (resolve: (value: unknown) => void) => {
        const selectArgs = ops.find((o) => o.op === "select")?.args ?? [];
        const selectOpts = selectArgs[1] as { head?: boolean } | undefined;
        const hasNeqTenant = ops.some((o) => o.op === "neq" && o.args[0] === "tenant_id");
        const tenantEq = ops.find((o) => o.op === "eq" && o.args[0] === "tenant_id");
        const archivedEq = ops.find((o) => o.op === "eq" && o.args[0] === "is_archived");
        if (ops.some((o) => o.op === "update" || o.op === "delete")) {
          resolve({ data: null, error: null });
          return;
        }
        if (selectOpts?.head) {
          resolve({ count: hasNeqTenant ? unreadOther : unreadTotal, data: null, error: null });
          return;
        }
        const archived = archivedEq?.args[1] === true;
        let rows = archived ? archivedRows : activeRows;
        if (tenantEq) {
          rows = rows.filter((row) => row.tenant_id === tenantEq.args[1]);
        }
        resolve({ data: rows, error: null });
      };
      return builder;
    },
  }),
}));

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

function tenant(
  tenantId: string,
  tenantName: string,
  isActive = false,
): TenantSwitcherTenant {
  return { tenantId, tenantName, isActive, isDefault: isActive };
}

function row(partial: Partial<Row> & Pick<Row, "id" | "title" | "tenant_id">): Row {
  return {
    category: "INFO",
    body: null,
    link: null,
    source_type: null,
    source_id: null,
    is_read: false,
    created_at: "2026-08-25T08:21:00.000Z",
    ...partial,
  };
}

function renderBell(tenants: TenantSwitcherTenant[], canSendInternalAnnouncement = false) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <TooltipProvider delay={0}>
        <SidebarProvider>
          <NotificationDialogProvider
            tenants={tenants}
            canSendInternalAnnouncement={canSendInternalAnnouncement}
          >
            <NotificationBell variant="footer" />
            <NotificationBell variant="host" />
          </NotificationDialogProvider>
        </SidebarProvider>
      </TooltipProvider>
    </I18nProvider>,
  );
}

async function openHistory() {
  fireEvent.click(screen.getByRole("button", { name: /Benachrichtigungen/ }));
  await waitFor(() =>
    expect(screen.getByRole("region", { name: de.dashboard.notifications.title })).toBeTruthy(),
  );
}

beforeEach(() => {
  inCalls.length = 0;
  activeRows = [];
  archivedRows = [];
  unreadTotal = 0;
  unreadOther = 0;
  openSupportTicket.mockReset();
});

describe("NotificationBell history sidebar", () => {
  it("zeigt keinen Mandanten-Filter und lädt nur den aktuellen Mandanten", async () => {
    activeRows = [
      row({ id: "n1", title: "Lead heiß", tenant_id: "a" }),
      row({ id: "n2", title: "Termin heute", tenant_id: "b" }),
    ];
    renderBell([tenant("a", "Nordbau", true), tenant("b", "Südwerk")]);
    await openHistory();
    const region = screen.getByRole("region", { name: de.dashboard.notifications.title });
    expect(within(region).queryByText(de.dashboard.notifications.filterCurrent)).toBeNull();
    expect(within(region).queryByText(de.dashboard.notifications.filterAll)).toBeNull();
    expect(within(region).getByText("Lead heiß")).toBeTruthy();
    expect(within(region).queryByText("Termin heute")).toBeNull();
    expect(within(region).queryByText("Südwerk")).toBeNull();
  });

  it("nennt andere Mandanten im Glocken-Label, ohne Gebäude-Badge", async () => {
    unreadTotal = 4;
    unreadOther = 2;
    renderBell([tenant("a", "Nordbau", true), tenant("b", "Südwerk")]);
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: "Benachrichtigungen, 4 ungelesen, davon 2 in anderen Mandanten",
        }),
      ).toBeTruthy(),
    );
    expect(document.querySelector('[data-icon="other-tenants"]')).toBeNull();
  });

  it("markiert nur IDs des aktuellen Mandanten als gelesen", async () => {
    unreadTotal = 3;
    unreadOther = 1;
    activeRows = [
      row({ id: "current-1", title: "Lead heiß", tenant_id: "a" }),
      row({ id: "other-1", title: "Termin heute", tenant_id: "b" }),
    ];
    renderBell([tenant("a", "Nordbau", true), tenant("b", "Südwerk")]);
    await openHistory();
    const markAll = await waitFor(() =>
      screen.getByRole("button", { name: de.dashboard.notifications.markAllRead }),
    );
    fireEvent.click(markAll);
    await waitFor(() => expect(inCalls.length).toBeGreaterThan(0));
    expect(inCalls.at(-1)).toEqual(["current-1"]);
  });

  it("zeigt keine Compose-Aktion in der Historie", async () => {
    renderBell([tenant("a", "Nordbau", true)], true);
    await openHistory();
    expect(
      screen.queryByRole("button", { name: de.dashboard.notifications.compose.send }),
    ).toBeNull();
  });

  it("öffnet Support-Tickets als Popup statt die Seite zu wechseln", async () => {
    activeRows = [
      row({
        id: "s1",
        title: "Neue Support-Antwort",
        tenant_id: "a",
        category: "SUPPORT",
        link: "/support/tickets/tick-1",
      }),
    ];
    renderBell([tenant("a", "Nordbau", true)]);
    await openHistory();
    fireEvent.click(await screen.findByRole("link", { name: "Neue Support-Antwort" }));
    expect(openSupportTicket).toHaveBeenCalledWith("tick-1");
  });

  it("öffnet Chat per easyerp:open-chat bei CHAT_MESSAGE", async () => {
    const openChatListener = vi.fn();
    window.addEventListener(OPEN_CHAT_EVENT, openChatListener);

    activeRows = [
      row({
        id: "c1",
        title: "Neue Chat-Nachricht",
        tenant_id: "a",
        category: "INFO",
        link: null,
        source_type: "CHAT_MESSAGE",
        source_id: "room-42",
      }),
    ];
    renderBell([tenant("a", "Nordbau", true)]);
    await openHistory();
    fireEvent.click(screen.getByRole("button", { name: "Neue Chat-Nachricht" }));

    expect(openChatListener).toHaveBeenCalledTimes(1);
    const event = openChatListener.mock.calls[0]![0] as CustomEvent<{ roomId: string }>;
    expect(event.detail.roomId).toBe("room-42");
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: de.dashboard.notifications.title })).toBeNull(),
    );

    window.removeEventListener(OPEN_CHAT_EVENT, openChatListener);
  });
});
