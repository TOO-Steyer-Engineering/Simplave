import { describe, expect, it } from "vitest";
import {
  defaultSizeForWidget,
  parseLayout,
  LAYOUT_VERSION,
  sizeConstraintsForWidget,
} from "@/lib/dashboard/dashboard-layout";
import { canvasWidgetRows, type CanvasWidget } from "@/lib/dashboard/dashboard-canvas";
import type { PanelDefinition } from "@/lib/dashboard/panel-catalog";

function kpiWidget(h: number): CanvasWidget {
  return {
    i: "kpi",
    kind: "metric",
    metricId: "projects.overdueMilestones",
    chart: "kpi",
    x: 0,
    y: 0,
    w: 3,
    h,
    status: "ready",
    data: { kind: "scalar", value: 0 },
  };
}

const punchClockPanel: PanelDefinition = {
  id: "panel.punchClock",
  labelKey: "x",
  defaultChart: "list",
  supportedCharts: ["list"],
  permissions: [],
};

describe("default widget sizes", () => {
  it("keeps compact KPI tiles one row so a label and number stay compact", () => {
    expect(defaultSizeForWidget("metric", "kpi")).toEqual({ w: 3, h: 1 });
    expect(sizeConstraintsForWidget("metric", "kpi")).toMatchObject({ minH: 1, maxH: 2 });
    expect(canvasWidgetRows(kpiWidget(1))).toBe(1);
  });

  it("keeps a saved KPI size instead of rewriting it to the default", () => {
    const parsed = parseLayout(
      {
        v: LAYOUT_VERSION,
        widgets: [
          {
            i: "kpi",
            kind: "metric",
            metricId: "finance.dunningEligible",
            chart: "kpi",
            x: 0,
            y: 0,
            w: 3,
            h: 2,
          },
        ],
      },
      [
        {
          id: "finance.dunningEligible",
          labelKey: "x",
          domain: "finance",
          permissions: [],
          kind: "scalar",
          defaultChart: "kpi",
          supportedCharts: ["kpi"],
          load: async () => ({ kind: "scalar", value: 0 }),
        },
      ]
    );
    expect(parsed[0]).toMatchObject({ w: 3, h: 2 });
  });

  it("uses a 4x4 pie tile so the donut sits in a compact centered box", () => {
    expect(defaultSizeForWidget("metric", "pie")).toEqual({ w: 4, h: 4 });
    expect(sizeConstraintsForWidget("metric", "pie").minH).toBe(3);
  });

  it("keeps a saved pie size instead of rewriting it to the default", () => {
    const parsed = parseLayout(
      {
        v: LAYOUT_VERSION,
        widgets: [
          {
            i: "pie",
            kind: "metric",
            metricId: "projects.status",
            chart: "pie",
            x: 0,
            y: 0,
            w: 4,
            h: 5,
          },
        ],
      },
      [
        {
          id: "projects.status",
          labelKey: "x",
          domain: "projects",
          permissions: [],
          kind: "breakdown",
          defaultChart: "pie",
          supportedCharts: ["pie"],
          load: async () => ({ kind: "breakdown", segments: [] }),
        },
      ]
    );
    expect(parsed[0]).toMatchObject({ w: 4, h: 5 });
  });

  it("uses a 4x4 punch clock instead of a wide list strip", () => {
    expect(defaultSizeForWidget("panel", "list", "panel.punchClock")).toEqual({ w: 4, h: 4 });
    expect(defaultSizeForWidget("panel", "list")).toEqual({ w: 6, h: 3 });
  });

  it("keeps a saved punch-clock size instead of rewriting it to the default", () => {
    const parsed = parseLayout(
      {
        v: LAYOUT_VERSION,
        widgets: [
          {
            i: "clock",
            kind: "panel",
            panelId: "panel.punchClock",
            chart: "list",
            x: 0,
            y: 0,
            w: 6,
            h: 3,
          },
        ],
      },
      [],
      [punchClockPanel]
    );
    expect(parsed[0]).toMatchObject({ w: 6, h: 3 });
  });
});
