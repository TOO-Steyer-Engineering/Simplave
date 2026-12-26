/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
let isMobile = false;

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  usePathname: () => "/dashboard/planning/calendar",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("react-dnd", () => ({
  DndProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("react-dnd-html5-backend", () => ({
  HTML5Backend: {},
}));

vi.mock("react-big-schedule", () => ({
  ViewType: { Day: 0, Week: 1, Month: 2, Quarter: 3, Year: 4 },
  Scheduler: () => <div data-testid="scheduler-mock" />,
  SchedulerData: class MockSchedulerData {
    config = { nonAgendaSlotMinHeight: 48 };
    setSchedulerLocale() {}
    setViewType() {}
    setDate() {}
    setResources() {}
    setEvents() {}
  },
}));

vi.mock("./EntryDialog", () => ({
  default: () => null,
}));

vi.mock("./actions", () => ({
  upsertPlanningEntrySystem: vi.fn(),
  updatePlanningEntryDates: vi.fn(),
  deletePlanningEntry: vi.fn(),
}));

import PlanningSchedulerClient from "./PlanningSchedulerClient";

const schedulerProps = {
  locale: "de",
  selectedProjectId: "",
  initialView: "week",
  initialDate: "2026-08-26",
  people: [
    {
      kind: "EMPLOYEE" as const,
      row_id: "p1",
      display_name: "Alex",
      department_name: null,
      company_name: null,
      job_title: null,
      is_member: true,
      member_role: null,
      comment: null,
    },
    {
      kind: "EMPLOYEE" as const,
      row_id: "p2",
      display_name: "Bea",
      department_name: null,
      company_name: null,
      job_title: null,
      is_member: true,
      member_role: null,
      comment: null,
    },
  ],
  entries: [],
  systemTypes: [
    {
      system_type_id: "st1",
      code: "VACATION",
      label: "Urlaub",
      color_hex: null,
      is_enabled: true,
      is_favorite: true,
      sort_order: 0,
      allows_project: false,
    },
  ],
  projects: [],
  costCenters: [],
};

beforeEach(() => {
  isMobile = false;
  replace.mockClear();
});

describe("PlanningSchedulerClient mobile scroll", () => {
  it("hält die Legende im eingebetteten Panel innerhalb des Paddings", () => {
    const { container } = render(<PlanningSchedulerClient {...schedulerProps} embedded />);
    const shell = container.querySelector(".planning-scheduler-shell");
    const legend = container.querySelector(".planning-scheduler-legend");
    const scrollHost = container.querySelector("[data-planning-scheduler-scroll]");
    expect(shell?.className).not.toContain("-mb-4");
    expect(scrollHost?.className).toContain("-mx-4");
    expect(legend?.className).toContain("px-0");
    expect(legend?.className).not.toContain("px-4");
  });

  it("hält Wochen-Grid-Overflow im Scheduler-Container", () => {
    const { container } = render(<PlanningSchedulerClient {...schedulerProps} />);

    const scrollHost = container.querySelector("[data-planning-scheduler-scroll]");
    expect(scrollHost?.className).toContain("overflow-x-auto");
    expect(scrollHost?.className).toContain("min-w-0");
  });

  it("CSS definiert horizontales Snap für Tageszellen", () => {
    const css = readFileSync(resolve(__dirname, "planning-scheduler.css"), "utf8");
    expect(css).toContain("scroll-snap-type: x proximity");
    expect(css).toContain("scroll-snap-align: start");
    expect(css).toContain("min-width: 4.5rem");
    expect(css).toContain("height: 36px");
  });

  it("CSS setzt Heute und Ansichts-Select links, Datum rechts, ohne Radio-Leiste", () => {
    const css = readFileSync(resolve(__dirname, "planning-scheduler.css"), "utf8");
    const toolbar = css.match(
      /\.planning-scheduler \.rbs thead \.ant-row\.ant-row-space-between \{[\s\S]*?\.planning-scheduler \.rbs \.header1-text/,
    )?.[0] ?? "";
    expect(toolbar).toMatch(/nth-child\(1\)[\s\S]*?order:\s*1/);
    expect(toolbar).toMatch(/nth-child\(2\)[\s\S]*?order:\s*2/);
    expect(toolbar).toMatch(/nth-child\(3\)[\s\S]*?display:\s*none/);
    expect(toolbar).not.toContain("flex: 0 0 100%");
    expect(toolbar).not.toContain("justify-content: center");
  });

  it("gibt der Mitarbeiter-Spalte in der Woche eine feste Pixelbreite statt 16%", () => {
    const src = readFileSync(resolve(__dirname, "PlanningSchedulerClient.tsx"), "utf8");
    expect(src).toContain("weekResourceTableWidth: PLANNING_WEEK_RESOURCE_TABLE_WIDTH_PX");
    expect(src).not.toMatch(/weekResourceTableWidth:\s*['"]16%/);
  });

  it("CSS hält die Mitarbeiter-Spalte auf Mobile lesbar und lässt die Woche horizontal scrollen", () => {
    const css = readFileSync(resolve(__dirname, "planning-scheduler.css"), "utf8");
    expect(css).toContain("min-width: 11rem");
    expect(css).toMatch(/\.planning-scheduler \.scheduler-view > div:last-child[\s\S]*overflow-x:\s*auto\s*!important/);
    expect(css).not.toMatch(/\.planning-scheduler \.ant-radio-group \{[\s\S]*flex-wrap:\s*nowrap/);
  });

  it("ersetzt Tag/Woche/Monat/Quartal/Jahr durch ein Select in allen drei Kalendern", () => {
    const src = readFileSync(resolve(__dirname, "PlanningSchedulerClient.tsx"), "utf8");
    const viewSelect = readFileSync(resolve(__dirname, "PlanningSchedulerViewSelect.tsx"), "utf8");
    const projectPage = readFileSync(resolve(__dirname, "../../projects/[projectId]/page.tsx"), "utf8");
    const overviewPage = readFileSync(resolve(__dirname, "page.tsx"), "utf8");
    const myPage = readFileSync(resolve(__dirname, "../my/page.tsx"), "utf8");
    expect(src).toContain("PlanningSchedulerViewSelect");
    expect(src).toContain("views: []");
    expect(viewSelect).toContain("data-planning-view-select");
    expect(viewSelect).toContain("SelectTrigger");
    expect(projectPage).toContain("PlanningSchedulerNoSSR");
    expect(overviewPage).toContain("PlanningSchedulerNoSSR");
    expect(myPage).toContain("PlanningSchedulerNoSSR");
  });

  it("erzwingt auf Mobile keine Tagesansicht mehr", async () => {
    isMobile = true;
    render(<PlanningSchedulerClient {...schedulerProps} />);

    await waitFor(() => {
      expect(replace).not.toHaveBeenCalled();
    });
  });

  it("wechselt mit Heute auf die Tagesansicht", () => {
    const src = readFileSync(resolve(__dirname, "PlanningSchedulerClient.tsx"), "utf8");
    const start = src.indexOf("const goToday");
    const end = src.indexOf("const leftCustomHeader");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const goToday = src.slice(start, end);
    expect(goToday).toContain('view: "day"');
  });
});

