import { describe, expect, it } from "vitest";

import { parseSupportTicketHref } from "@/lib/support/support-ticket-link";

describe("parseSupportTicketHref", () => {
  it("liest die Ticket-Id aus dem Support-Pfad", () => {
    expect(parseSupportTicketHref("/support/tickets/tick-1")).toBe("tick-1");
    expect(parseSupportTicketHref("/support/tickets/tick-1?foo=1")).toBe("tick-1");
    expect(parseSupportTicketHref("https://simplave.example.com/support/tickets/tick-1")).toBe(
      "tick-1",
    );
  });

  it("ignoriert Liste, Neu-Anlage und fremde Links", () => {
    expect(parseSupportTicketHref("/support/tickets")).toBeNull();
    expect(parseSupportTicketHref("/support/tickets?create=1")).toBeNull();
    expect(parseSupportTicketHref("/support/tickets/new")).toBeNull();
    expect(parseSupportTicketHref("/dashboard/tasks/tick-1")).toBeNull();
    expect(parseSupportTicketHref(null)).toBeNull();
  });
});
