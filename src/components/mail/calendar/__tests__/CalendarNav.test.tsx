/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Routes } from "@/lib/routes";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useElementWidthBelow: () => false,
  useMaxWidth: () => false,
}));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

import { CalendarNav } from "@/components/mail/calendar/CalendarNav";

function renderNav(
  overrides?: Partial<{
    view: "day" | "week" | "month";
    onViewChange: ReturnType<typeof vi.fn>;
    onFocusDateChange: ReturnType<typeof vi.fn>;
  }>,
) {
  const onViewChange = overrides?.onViewChange ?? vi.fn();
  const onFocusDateChange = overrides?.onFocusDateChange ?? vi.fn();
  render(
    <CalendarNav
      view={overrides?.view ?? "week"}
      focusDate={new Date(2026, 8, 7)}
      onViewChange={onViewChange}
      onFocusDateChange={onFocusDateChange}
      eventCountByDay={new Map()}
    />,
  );
  return { onViewChange, onFocusDateChange };
}

describe("CalendarNav", () => {
  it("wechselt die Ansicht über das Icon-Menü", () => {
    const { onViewChange } = renderNav({ view: "week" });
    fireEvent.click(screen.getByRole("button", { name: "mail.calendar.week" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "mail.calendar.month" }));
    expect(onViewChange).toHaveBeenCalledWith("month");
  });

  it("wechselt mit Heute in die Tagesansicht und setzt das Fokusdatum", () => {
    const { onViewChange, onFocusDateChange } = renderNav({ view: "week" });
    fireEvent.click(screen.getByRole("button", { name: "mail.calendar.today" }));
    expect(onViewChange).toHaveBeenCalledWith("day");
    expect(onFocusDateChange).toHaveBeenCalled();
  });

  it("hängt keine Mail-Einstellungen unter den Mini-Kalender", () => {
    renderNav();
    expect(screen.queryByText("nav.appMailSignature")).toBeNull();
    expect(screen.queryByText("mail.goToSettings")).toBeNull();
    expect(screen.queryByText("mail.settings.cleanupTitle")).toBeNull();
    expect(document.querySelector(`a[href="${Routes.mail.signature}"]`)).toBeNull();
    expect(document.querySelector(`a[href="${Routes.mail.settings}"]`)).toBeNull();
    expect(document.querySelector(`a[href="${Routes.mail.settingsCleanup}"]`)).toBeNull();
    expect(screen.queryByText("mail.calendar.backToMail")).toBeNull();
    expect(document.querySelector(`a[href="${Routes.mail.root}"]`)).toBeNull();
  });

  it("legt neuen Termin nicht mehr als Nav-Button an", () => {
    renderNav();
    expect(screen.queryByRole("button", { name: "mail.calendar.newEvent" })).toBeNull();
  });

  it("zeigt Konten und blendet Kalender über die Checkbox um", () => {
    const onToggleCalendar = vi.fn();
    render(
      <CalendarNav
        view="week"
        focusDate={new Date(2026, 8, 23)}
        onViewChange={vi.fn()}
        onFocusDateChange={vi.fn()}
        eventCountByDay={new Map()}
        accounts={[
          {
            id: "acc-1",
            kind: "personal",
            provider: "microsoft365_graph",
            display_name: "Max",
            email_address: "max@example.com",
            sync_enabled: true,
            sync_mode: "polling",
            status: "active",
            last_error: null,
            last_sync_at: null,
          },
        ]}
        calendars={[
          {
            id: "cal-1",
            account_id: "acc-1",
            name: "Kalender",
            color: "#107C10",
            kind: "mine",
            owner_email: null,
            sync_error: null,
            is_default: true,
            visible: true,
          },
        ]}
        onToggleCalendar={onToggleCalendar}
      />,
    );
    expect(screen.queryByText("mail.calendar.miniHint")).toBeNull();
    expect(screen.getByText("max@example.com")).toBeTruthy();
    expect(screen.getByText("mail.calendar.myCalendars")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Kalender" }));
    expect(onToggleCalendar).toHaveBeenCalledWith("cal-1", false);
  });
});
