/** @vitest-environment jsdom */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/app/(main)/dashboard/_actions/punch-clock", () => ({
  getPunchState: vi.fn(async () => ({
    ok: true,
    employeeId: "emp-1",
    today: "2026-07-13",
    session: null,
    segment: null,
    projects: [],
    segments: [],
  })),
  punchClockIn: vi.fn(async () => ({ ok: true })),
  punchClockOut: vi.fn(async () => ({ ok: true })),
  punchSwitchSegment: vi.fn(async () => ({ ok: true })),
  punchBookDay: vi.fn(async () => ({ ok: true })),
  punchManualEntry: vi.fn(async () => ({ ok: true })),
}));

import { getPunchState } from "@/app/(main)/dashboard/_actions/punch-clock";
if (typeof window !== "undefined") {
  window.matchMedia = ((query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
}

import { PunchClockWidgetBody } from "@/components/dashboard/PunchClockWidgetBody";

describe("PunchClockWidgetBody", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the clock-in action when the user is clocked out", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <PunchClockWidgetBody />
      </I18nProvider>
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: de.dashboard.panels.punch.clockIn })
      ).toBeTruthy()
    );
  });

  it("opens the manual entry dialog when clocked out", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <PunchClockWidgetBody />
      </I18nProvider>
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: de.dashboard.panels.punch.manualEntry })
      ).toBeTruthy()
    );
    fireEvent.click(
      screen.getByRole("button", { name: de.dashboard.panels.punch.manualEntry })
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(de.dashboard.panels.punch.manualFrom)).toBeTruthy();
    expect(screen.getByText(de.dashboard.panels.punch.manualTo)).toBeTruthy();
  });

  it("shows today's segment history below the controls", async () => {
    vi.mocked(getPunchState).mockResolvedValue({
      ok: true,
      employeeId: "emp-1",
      today: "2026-07-13",
      session: { id: "s1" },
      segment: {
        segment_type: "INTERNAL",
        project_id: null,
        started_at: "2026-07-13T09:00:00Z",
      },
      projects: [{ id: "p1", code: "A", name: "Alpha" }],
      segments: [
        {
          id: "seg-1",
          segment_type: "INTERNAL",
          project_id: null,
          started_at: "2026-07-13T08:00:00Z",
          ended_at: "2026-07-13T09:00:00Z",
        },
        {
          id: "seg-2",
          segment_type: "PROJECT",
          project_id: "p1",
          started_at: "2026-07-13T09:00:00Z",
          ended_at: null,
        },
      ],
    });

    render(
      <I18nProvider locale="de" messages={de}>
        <PunchClockWidgetBody />
      </I18nProvider>
    );

    await waitFor(() =>
      expect(screen.getByText(de.dashboard.panels.punch.historyTitle)).toBeTruthy()
    );
    expect(screen.getAllByText(/A · Alpha/).length).toBeGreaterThan(0);
    expect(screen.getByText(/läuft/)).toBeTruthy();
  });

  it("hides the project select when not on the project segment", async () => {
    vi.mocked(getPunchState).mockResolvedValue({
      ok: true,
      employeeId: "emp-1",
      today: "2026-07-13",
      session: { id: "s1" },
      segment: {
        segment_type: "INTERNAL",
        project_id: null,
        started_at: "2026-07-13T09:00:00Z",
      },
      projects: [{ id: "p1", code: "A", name: "Alpha" }],
      segments: [],
    });

    render(
      <I18nProvider locale="de" messages={de}>
        <PunchClockWidgetBody />
      </I18nProvider>
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: de.dashboard.panels.punch.segment.PROJECT })
      ).toBeTruthy()
    );
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("shows the project select when the project segment is active", async () => {
    vi.mocked(getPunchState).mockResolvedValue({
      ok: true,
      employeeId: "emp-1",
      today: "2026-07-13",
      session: { id: "s1" },
      segment: {
        segment_type: "PROJECT",
        project_id: "p1",
        started_at: "2026-07-13T09:00:00Z",
      },
      projects: [{ id: "p1", code: "A", name: "Alpha" }],
      segments: [],
    });

    render(
      <I18nProvider locale="de" messages={de}>
        <PunchClockWidgetBody />
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByRole("combobox")).toBeTruthy());
    expect(screen.getByText("A · Alpha")).toBeTruthy();
  });
});
