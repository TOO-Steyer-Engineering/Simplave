/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

const getUpcomingAgenda = vi.fn();

vi.mock("@/app/(main)/dashboard/_actions/agenda", () => ({
  getUpcomingAgenda: (...args: unknown[]) => getUpcomingAgenda(...args),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

vi.mock("@/components/mail/calendar/CalendarEntityLinkPanel", () => ({
  CalendarEntityLinkPanel: () => <div data-testid="calendar-links" />,
}));

import { AgendaWidgetBody } from "@/components/dashboard/AgendaWidgetBody";

const EVENT = {
  id: "evt-1",
  subject: "Baubesprechung wöchentlich (BV-2025-003)",
  starts_at: "2026-09-15T06:00:00.000Z",
  ends_at: "2026-09-15T07:00:00.000Z",
  all_day: false,
  location: "Baustelle",
  organizer_address: "a@example.com",
  my_response: "organizer",
  status: "confirmed",
};

describe("AgendaWidgetBody mobile", () => {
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

  it("überlagert den Dialog-Schließen-Button nicht mit Seiten-Chrome", async () => {
    getUpcomingAgenda.mockResolvedValue({
      ok: true,
      events: [
        {
          id: "evt-1",
          subject: EVENT.subject,
          starts_at: EVENT.starts_at,
          ends_at: EVENT.ends_at,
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

    fireEvent.click(
      await waitFor(() => screen.getByRole("button", { name: /Baubesprechung/i })),
    );

    const dialog = await waitFor(() => screen.getByRole("dialog"));
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    expect(dialog.querySelector('[data-slot="sheet-content"]')).toBeNull();
    expect(dialog.querySelector('[data-slot="sheet-close"]')).toBeNull();

    const close = dialog.querySelector('[data-slot="dialog-close"]');
    expect(close).toBeTruthy();

    await waitFor(() => {
      expect(screen.getAllByText(EVENT.subject).length).toBeGreaterThan(1);
    });

    const title = dialog.querySelector("h2:not([data-slot='dialog-title'])");
    expect(title?.textContent).toBe(EVENT.subject);
    expect(title?.closest("[data-mobile-first-chrome]")).toBeNull();
  });
});
