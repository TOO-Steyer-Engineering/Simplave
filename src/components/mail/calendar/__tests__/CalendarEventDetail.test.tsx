/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

const isMobile = vi.hoisted(() => ({ current: false }));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile.current,
}));

vi.mock("@/components/mail/calendar/CalendarEntityLinkPanel", () => ({
  CalendarEntityLinkPanel: () => <div data-testid="calendar-links" />,
}));

import { CalendarEventDetail } from "@/components/mail/calendar/CalendarEventDetail";

const EVENT = {
  id: "evt-1",
  subject: "Kickoff",
  location: "Büro",
  starts_at: "2026-09-07T08:00:00.000Z",
  ends_at: "2026-09-07T09:00:00.000Z",
  all_day: false,
  organizer_address: "a@example.com",
  my_response: "organizer",
  status: "confirmed",
};

describe("CalendarEventDetail", () => {
  beforeEach(() => {
    isMobile.current = false;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ event: EVENT, attendees: [], links: [], linkedSiteLogEntries: [] }),
      }),
    );
  });

  it("bietet Bearbeiten und Löschen neben RSVP", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <CalendarEventDetail
        eventId="evt-1"
        onInvitation={vi.fn()}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kickoff")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "common.edit" }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "evt-1", subject: "Kickoff" }));
    expect(screen.queryByRole("button", { name: "common.delete" })).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("kopiert den kanonischen Termin-Link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <CalendarEventDetail
        eventId="evt-1"
        onInvitation={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kickoff")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "mail.calendar.copyLink" }));
    const copy = screen.getByRole("button", { name: "mail.calendar.copyLink" });
    expect(copy.className).toContain("size-8");
    expect(copy.className).not.toContain("size-7");
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/dashboard/mail/calendar?event=evt-1`,
      );
    });
  });

  it("lässt im Overlay rechts Platz für den Schließen-Button", async () => {
    render(
      <CalendarEventDetail
        eventId="evt-1"
        inSheet
        onInvitation={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kickoff")).toBeTruthy();
    });

    const header = screen.getByText("Kickoff").closest("div");
    expect(header?.className).toContain("pr-14");
  });

  it("setzt im Overlay keinen Seiten-Chrome-Header", async () => {
    isMobile.current = true;
    render(
      <CalendarEventDetail
        eventId="evt-1"
        inSheet
        onInvitation={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kickoff")).toBeTruthy();
    });

    const header = screen.getByText("Kickoff").closest("div");
    expect(header?.hasAttribute("data-mobile-first-chrome")).toBe(false);
    expect(header?.className).toContain("pr-14");
  });

  it("zeigt pending-teams nicht als Join-Link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          event: { ...EVENT, online_meeting_url: "pending-teams" },
          attendees: [],
          links: [],
          linkedSiteLogEntries: [],
        }),
      }),
    );

    render(
      <CalendarEventDetail
        eventId="evt-1"
        onInvitation={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kickoff")).toBeTruthy();
    });
    expect(screen.queryByRole("link", { name: "mail.calendar.joinTeams" })).toBeNull();
  });

  it("öffnet am Termin Bearbeiten und Löschen per Rechtsklick", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          event: EVENT,
          attendees: [],
          links: [],
          linkedSiteLogEntries: [],
        }),
      }),
    );

    render(
      <CalendarEventDetail eventId="evt-1" onInvitation={vi.fn()} onEdit={onEdit} onDelete={onDelete} />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kickoff")).toBeTruthy();
    });
    fireEvent.contextMenu(screen.getByText("Kickoff"));
    fireEvent.click(screen.getByRole("menuitem", { name: "common.edit" }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "evt-1" }));
    fireEvent.contextMenu(screen.getByText("Kickoff"));
    fireEvent.click(screen.getByRole("menuitem", { name: "common.delete" }));
    expect(onDelete).toHaveBeenCalledWith("evt-1");
  });

  it("zeigt einen gespeicherten https-Besprechungslink", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          event: { ...EVENT, online_meeting_url: "https://zoom.us/j/123" },
          attendees: [],
          links: [],
          linkedSiteLogEntries: [],
        }),
      }),
    );

    render(
      <CalendarEventDetail
        eventId="evt-1"
        onInvitation={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "mail.calendar.joinZoom" }).getAttribute("href")).toBe(
        "https://zoom.us/j/123",
      );
      expect(screen.getByText("mail.calendar.providerZoom")).toBeTruthy();
    });
  });
});
