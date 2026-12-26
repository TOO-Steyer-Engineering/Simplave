import { describe, expect, it } from "vitest";
import {
  buildDefaultLayout,
  parseLayout,
  LAYOUT_VERSION,
} from "@/lib/dashboard/dashboard-layout";
import type { MetricDefinition } from "@/lib/dashboard/metric-types";
import type { PanelDefinition, PanelId } from "@/lib/dashboard/panel-catalog";

function metric(id: string, defaultChart: MetricDefinition["defaultChart"]): MetricDefinition {
  const isKpi = defaultChart === "kpi";
  return {
    id,
    labelKey: "x",
    domain: "hr",
    permissions: [],
    kind: isKpi ? "scalar" : "breakdown",
    defaultChart,
    supportedCharts: [defaultChart],
    load: async () => (isKpi ? { kind: "scalar", value: 0 } : { kind: "breakdown", segments: [] }),
  };
}

function panel(id: PanelId, defaultChart: PanelDefinition["defaultChart"] = "list"): PanelDefinition {
  return {
    id,
    labelKey: "x",
    defaultChart,
    supportedCharts: ["list", "grid"],
    permissions: [],
  };
}

const startPanels: PanelDefinition[] = [
  panel("panel.actionStrip", "grid"),
  panel("panel.tasks", "list"),
  panel("panel.agenda", "list"),
];

const startMetrics: MetricDefinition[] = [
  metric("hr.presence", "pie"),
  metric("hr.headcountByDepartment", "bar"),
];

const extraFinance = metric("finance.openInvoices", "kpi");

function byId(widgets: ReturnType<typeof buildDefaultLayout>, id: string) {
  return widgets.find((w) => w.i === id || w.panelId === id || w.metricId === id);
}

describe("buildDefaultLayout 2+3 start board", () => {
  it("places the five start widgets on the 2+3 grid and ignores extra catalog metrics", () => {
    const widgets = buildDefaultLayout([...startMetrics, extraFinance], startPanels);

    expect(widgets).toHaveLength(5);
    expect(widgets.some((w) => w.metricId === "finance.openInvoices")).toBe(false);

    expect(byId(widgets, "panel.actionStrip")).toMatchObject({
      i: "panel.actionStrip",
      kind: "panel",
      panelId: "panel.actionStrip",
      chart: "grid",
      x: 0,
      y: 0,
      w: 6,
      h: 3,
    });
    expect(byId(widgets, "panel.tasks")).toMatchObject({
      i: "panel.tasks",
      kind: "panel",
      panelId: "panel.tasks",
      chart: "list",
      x: 6,
      y: 0,
      w: 6,
      h: 3,
    });
    expect(byId(widgets, "hr.presence")).toMatchObject({
      i: "hr.presence",
      kind: "metric",
      metricId: "hr.presence",
      chart: "pie",
      x: 0,
      y: 3,
      w: 4,
      h: 4,
    });
    expect(byId(widgets, "hr.headcountByDepartment")).toMatchObject({
      i: "hr.headcountByDepartment",
      kind: "metric",
      metricId: "hr.headcountByDepartment",
      chart: "bar",
      x: 4,
      y: 3,
      w: 4,
      h: 4,
    });
    expect(byId(widgets, "panel.agenda")).toMatchObject({
      i: "panel.agenda",
      kind: "panel",
      panelId: "panel.agenda",
      chart: "list",
      x: 8,
      y: 3,
      w: 4,
      h: 4,
    });
  });

  it("packs the bottom row left when agenda is missing", () => {
    const widgets = buildDefaultLayout(
      startMetrics,
      startPanels.filter((p) => p.id !== "panel.agenda")
    );

    expect(widgets).toHaveLength(4);
    expect(byId(widgets, "hr.presence")).toMatchObject({ x: 0, y: 3, w: 4, h: 4 });
    expect(byId(widgets, "hr.headcountByDepartment")).toMatchObject({ x: 4, y: 3, w: 4, h: 4 });
    expect(byId(widgets, "panel.agenda")).toBeUndefined();
  });

  it("keeps agenda on the bottom row when HR metrics are missing", () => {
    const widgets = buildDefaultLayout([], startPanels);

    expect(widgets).toHaveLength(3);
    expect(byId(widgets, "panel.actionStrip")).toMatchObject({ x: 0, y: 0, w: 6, h: 3 });
    expect(byId(widgets, "panel.tasks")).toMatchObject({ x: 6, y: 0, w: 6, h: 3 });
    expect(byId(widgets, "panel.agenda")).toMatchObject({ x: 0, y: 3, w: 4, h: 4 });
  });

  it("lifts the bottom row to y:0 when no start panels are allowed", () => {
    const widgets = buildDefaultLayout(startMetrics, []);

    expect(widgets).toHaveLength(2);
    expect(byId(widgets, "hr.presence")).toMatchObject({ x: 0, y: 0, w: 4, h: 4 });
    expect(byId(widgets, "hr.headcountByDepartment")).toMatchObject({ x: 4, y: 0, w: 4, h: 4 });
  });

  it("returns an empty board when none of the start widgets are allowed", () => {
    expect(buildDefaultLayout([extraFinance], [panel("panel.punchClock")])).toEqual([]);
  });
});

describe("parseLayout does not rewrite a saved KPI board into the start layout", () => {
  it("keeps a stored finance KPI instead of replacing it with the 2+3 board", () => {
    const parsed = parseLayout(
      {
        v: LAYOUT_VERSION,
        widgets: [
          {
            i: "kpi",
            kind: "metric",
            metricId: "finance.openInvoices",
            chart: "kpi",
            x: 0,
            y: 0,
            w: 3,
            h: 1,
          },
        ],
      },
      [extraFinance],
      []
    );

    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      metricId: "finance.openInvoices",
      chart: "kpi",
      x: 0,
      y: 0,
    });
  });
});
