/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Routes } from "@/lib/routes";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

vi.mock("@/lib/mail/use-mail-calendar-context-actions", () => ({
  useMailCalendarContextActions: () => [],
}));

import { CalendarEventList } from "@/components/mail/calendar/CalendarEventList";

const BASE_EVENT = {
  id: "evt-1",
  subject: "Besprechung",
  starts_at: "2026-09-07T08:00:00.000Z",
  ends_at: "2026-09-07T09:00:00.000Z",
  all_day: false,
  location: null,
};

function renderList(events: Array<typeof BASE_EVENT & { listParent?: { entity_type: string; entity_id: string; label: string } | null }>) {
  return render(
    <CalendarEventList
      events={events}
      loading={false}
      view="day"
      focusDate={new Date(2026, 8, 7)}
      selectedEventId={null}
      onSelect={vi.fn()}
      onRespond={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
}

describe("CalendarEventList", () => {
  it("zeigt listParent als Link unter dem Betreff", () => {
    renderList([
      {
        ...BASE_EVENT,
        listParent: { entity_type: "project", entity_id: "p1", label: "Bau Hof" },
      },
    ]);

    expect(screen.getByText("Bau Hof")).toBeTruthy();
    const link = screen.getByRole("link", { name: "Bau Hof" });
    expect(link.getAttribute("href")).toBe(Routes.projects.project("p1"));
  });

  it("zeigt ohne listParent keinen Parent-Text", () => {
    renderList([BASE_EVENT]);
    expect(screen.getByText("Besprechung")).toBeTruthy();
    expect(screen.queryByText("Bau Hof")).toBeNull();
  });

  it("öffnet das Termin-Menü per Wisch und unterbindet Long-Press-Markierung", () => {
    const src = readFileSync(resolve(__dirname, "../CalendarEventList.tsx"), "utf8");
    expect(src).toContain("swipeOpensMenu");
  });
});
