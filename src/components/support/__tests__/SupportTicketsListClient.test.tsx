/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { SupportTicketRow } from "@/lib/support/support-ticket-types";
import { SupportTicketsListClient } from "../SupportTicketsListClient";

const openSupportTicket = vi.fn();

vi.mock("@/lib/support/support-ticket-dialog-context", () => ({
  useOpenSupportTicket: () => openSupportTicket,
}));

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

describe("SupportTicketsListClient", () => {
  it("öffnet das Ticket als Popup und behält den Deep-Link", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <SupportTicketsListClient tickets={[ticket]} />
      </I18nProvider>,
    );

    const link = screen.getByRole("link", { name: /Login hängt/ });
    expect(link.getAttribute("href")).toBe("/support/tickets/tick-1");
    fireEvent.click(link);
    expect(openSupportTicket).toHaveBeenCalledWith("tick-1");
  });
});
