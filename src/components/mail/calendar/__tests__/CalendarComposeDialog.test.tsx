/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MailAccount } from "@/lib/mail/types";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

import { CalendarComposeDialog } from "@/components/mail/calendar/CalendarComposeDialog";

const activeAccount: MailAccount = {
  id: "acc-1",
  kind: "personal",
  provider: "microsoft365_graph",
  display_name: "Ada",
  email_address: "ada@example.com",
  sync_enabled: true,
  sync_mode: "push",
  status: "active",
  last_error: null,
  last_sync_at: null,
  use_role: "owner",
};

describe("CalendarComposeDialog onCreated", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("übergibt die Event-Id nach erfolgreichem POST", async () => {
    const onCreated = vi.fn();
    const onOpenChange = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: "evt-new" }),
      }),
    );

    render(
      <CalendarComposeDialog
        open
        onOpenChange={onOpenChange}
        accounts={[activeAccount]}
        prefill={null}
        focusDate={new Date("2026-09-07T10:00:00.000Z")}
        onCreated={onCreated}
      />,
    );

    const [subjectInput] = screen.getAllByRole("textbox");
    fireEvent.change(subjectInput, {
      target: { value: "Neuer Termin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "common.save" }));

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith("evt-new");
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("ruft onCreated ohne Argument nach PATCH auf", async () => {
    const onCreated = vi.fn();
    const onOpenChange = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      }),
    );

    render(
      <CalendarComposeDialog
        open
        onOpenChange={onOpenChange}
        accounts={[activeAccount]}
        prefill={null}
        focusDate={new Date("2026-09-07T10:00:00.000Z")}
        eventId="evt-existing"
        onCreated={onCreated}
      />,
    );

    const [subjectInput] = screen.getAllByRole("textbox");
    fireEvent.change(subjectInput, {
      target: { value: "Geänderter Termin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "common.save" }));

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith();
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("nutzt Sheet-Padding und border-input an Teilnehmer und Teams", () => {
    render(
      <CalendarComposeDialog
        open
        onOpenChange={vi.fn()}
        accounts={[activeAccount]}
        prefill={null}
        focusDate={new Date("2026-09-07T10:00:00.000Z")}
        onCreated={vi.fn()}
      />,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    const scroll = content?.querySelector(".overflow-y-auto");
    expect(scroll?.className).toMatch(/\bpx-4\b/);

    const attendees = screen.getByPlaceholderText("mail.calendar.attendeesHint");
    expect(attendees.parentElement?.className.split(/\s+/)).toContain("border-input");

    const teamsBox = screen.getByRole("checkbox").closest("div");
    expect(teamsBox?.className.split(/\s+/)).toContain("border-input");
  });

  it("sendet den eingefügten Besprechungslink mit isOnlineMeeting", async () => {
    const onCreated = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "evt-meet" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <CalendarComposeDialog
        open
        onOpenChange={vi.fn()}
        accounts={[activeAccount]}
        prefill={null}
        focusDate={new Date("2026-09-07T10:00:00.000Z")}
        onCreated={onCreated}
      />,
    );

    fireEvent.click(screen.getByRole("checkbox"));
    const meetingUrl = screen.getByPlaceholderText("mail.calendar.meetingUrlPlaceholder");
    fireEvent.change(meetingUrl, {
      target: { value: "https://teams.microsoft.com/l/meetup-join/abc" },
    });
    const [subjectInput] = screen.getAllByRole("textbox");
    fireEvent.change(subjectInput, { target: { value: "Standup" } });
    fireEvent.click(screen.getByRole("button", { name: "common.save" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as { body: string }).body) as {
      isOnlineMeeting?: boolean;
      onlineMeetingUrl?: string;
      bodyHtml?: string;
    };
    expect(body.isOnlineMeeting).toBe(true);
    expect(body.onlineMeetingUrl).toBe("https://teams.microsoft.com/l/meetup-join/abc");
    expect(body.bodyHtml).toContain("https://teams.microsoft.com/l/meetup-join/abc");
    expect(body.bodyHtml).toContain("mail.calendar.joinTeams");
    expect(onCreated).toHaveBeenCalledWith("evt-meet");
  });

  it("zeigt einen erkannten Zoom-Link als Zoom statt als URL", () => {
    render(
      <CalendarComposeDialog
        open
        onOpenChange={vi.fn()}
        accounts={[activeAccount]}
        prefill={null}
        focusDate={new Date("2026-09-07T10:00:00.000Z")}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByPlaceholderText("mail.calendar.meetingUrlPlaceholder"), {
      target: { value: "https://us02web.zoom.us/j/999" },
    });

    expect(screen.getByText("mail.calendar.providerZoom")).toBeTruthy();
    expect(screen.queryByPlaceholderText("mail.calendar.meetingUrlPlaceholder")).toBeNull();
  });
});
