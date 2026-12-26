/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

const getUpcomingAgenda = vi.fn();

vi.mock("@/app/(main)/dashboard/_actions/agenda", () => ({
  getUpcomingAgenda: (...args: unknown[]) => getUpcomingAgenda(...args),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

vi.mock("@/components/mail/calendar/CalendarEntityLinkPanel", () => ({
  CalendarEntityLinkPanel: () => <div data-testid="calendar-links" />,
}));

import { AgendaWidgetBody } from "@/components/dashboard/AgendaWidgetBody";

const EVENT = {
  id: "evt-1",
  subject: "Baubesprechung",
  starts_at: "2026-09-15T06:00:00.000Z",
  ends_at: "2026-09-15T07:00:00.000Z",
  all_day: false,
  location: "Baustelle",
  organizer_address: "a@example.com",
  my_response: "organizer",
  status: "confirmed",
};

describe("AgendaWidgetBody", () => {
  beforeEach(() => {
    getUpcomingAgenda.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ event: EVENT, attendees: [], links: [], linkedSiteLogEntries: [] }),
      }),
    );
  });

  it("öffnet den Termin im View-Modal statt in der Seitenleiste", async () => {
    getUpcomingAgenda.mockResolvedValue({
      ok: true,
      events: [
        {
          id: "evt-1",
          subject: "Baubesprechung",
          starts_at: "2026-09-15T06:00:00.000Z",
          ends_at: "2026-09-15T07:00:00.000Z",
          all_day: false,
          location: "Baustelle",
        },
      ],
    });

    render(
      <I18nProvider locale="de" messages={de}>
        <AgendaWidgetBody />
      </I18nProvider>,
    );

    const trigger = await waitFor(() => screen.getByRole("button", { name: /Baubesprechung/i }));
    expect(screen.queryByRole("link", { name: /Baubesprechung/i })).toBeNull();

    fireEvent.click(trigger);

    const dialog = await waitFor(() => screen.getByRole("dialog"));
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    expect(dialog.querySelector('[data-slot="sheet-close"]')).toBeNull();
    expect(dialog.querySelector('[data-slot="dialog-close"]')).toBeTruthy();
    expect(dialog.className).toContain("sm:max-w-[min(56rem,calc(100vw-2rem))]");
    await waitFor(() => {
      expect(screen.getAllByText("Baubesprechung").length).toBeGreaterThan(1);
    });
  });
});
