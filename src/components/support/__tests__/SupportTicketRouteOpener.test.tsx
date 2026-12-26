/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SupportTicketRouteOpener } from "../SupportTicketRouteOpener";

const openTicket = vi.fn();
const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("@/lib/support/support-ticket-dialog-context", () => ({
  useSupportTicketDialog: () => ({
    ticketId: null,
    openTicket,
    closeTicket: vi.fn(),
  }),
}));

describe("SupportTicketRouteOpener", () => {
  it("öffnet das Ticket-Popup und wechselt auf die Liste", () => {
    render(<SupportTicketRouteOpener ticketId="tick-1" />);
    expect(openTicket).toHaveBeenCalledWith("tick-1");
    expect(replace).toHaveBeenCalledWith("/support/tickets");
  });
});
