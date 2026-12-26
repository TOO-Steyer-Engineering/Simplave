/** @vitest-environment jsdom */

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { SupportTicketRow } from "@/lib/support/support-ticket-types";
import { SupportTicketDialogProvider } from "@/lib/support/support-ticket-dialog-context";
import { fetchTicketDetailAction } from "@/app/(main)/support/tickets/actions";
import { SupportTicketDialogHost } from "../SupportTicketDialogHost";

const ticket: SupportTicketRow = {
  id: "tick-1",
  tenant_id: "tenant-1",
  hub_ticket_id: null,
  created_by: "user-1",
  type: "bug",
  module: "other",
  subject: "Login hängt",
  status: "open",
  diagnostics_json: {},
  sync_status: "synced",
  sync_error: null,
  last_synced_at: null,
  created_at: "2026-09-08T00:00:00.000Z",
  updated_at: "2026-09-08T00:00:00.000Z",
};

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/app/(main)/support/tickets/actions", () => ({
  fetchTicketDetailAction: vi.fn(async () => ({
    ticket,
    messages: [],
  })),
  postTicketMessageAction: vi.fn(),
  syncTicketAction: vi.fn(),
}));

describe("SupportTicketDialogHost", () => {
  it("öffnet das Ticket als rechte Leiste ohne Zurück zur Ticketliste", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <SupportTicketDialogProvider initialTicketId="tick-1">
          <SupportTicketDialogHost />
        </SupportTicketDialogProvider>
      </I18nProvider>,
    );

    await waitFor(() => expect(screen.getByText("Login hängt")).toBeTruthy());
    expect(screen.queryByText(de.support.tickets.back_to_list)).toBeNull();
    expect(document.querySelector("[data-slot='sheet-content']")).toBeTruthy();
  });

  it("lädt Ticketinhalt nicht ohne geöffnetes Ticket", () => {
    vi.mocked(fetchTicketDetailAction).mockClear();
    render(
      <I18nProvider locale="de" messages={de}>
        <SupportTicketDialogProvider>
          <SupportTicketDialogHost />
        </SupportTicketDialogProvider>
      </I18nProvider>,
    );
    expect(fetchTicketDetailAction).not.toHaveBeenCalled();
    expect(document.querySelector("[data-slot='sheet-content']")).toBeNull();
  });
});
