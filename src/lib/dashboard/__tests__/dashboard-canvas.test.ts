import { describe, expect, it } from "vitest";
import {
  gridStackNodeFromWidget,
  mobileActionStripRows,
  planGridStackSync,
  withMobileFittedHeight,
  type CanvasWidget,
} from "@/lib/dashboard/dashboard-canvas";

function strip(itemCount: number, h = 2): CanvasWidget {
  return {
    i: "panel.actionStrip",
    kind: "panel",
    panelId: "panel.actionStrip",
    chart: "grid",
    x: 0,
    y: 0,
    w: 6,
    h,
    status: "ready",
    panelData: {
      kind: "actionStrip",
      items: Array.from({ length: itemCount }, (_, index) => ({
        id: `item.${index}`,
        labelKey: "dashboard.overview.action.empty",
        count: 1,
        href: "/",
      })),
    },
  };
}

describe("mobileActionStripRows", () => {
  it("keeps an empty strip at two rows", () => {
    expect(mobileActionStripRows(0, "grid")).toBe(2);
  });

  it("grows a six-item grid so two chips per row fit without inner scroll", () => {
    expect(mobileActionStripRows(6, "grid")).toBe(5);
  });

  it("uses one row per list item", () => {
    expect(mobileActionStripRows(4, "list")).toBe(5);
  });
});

describe("withMobileFittedHeight", () => {
  it("raises the action strip to the content height", () => {
    expect(withMobileFittedHeight(strip(6)).h).toBe(5);
  });

  it("leaves other panels unchanged", () => {
    const tasks: CanvasWidget = {
      i: "panel.tasks",
      kind: "panel",
      panelId: "panel.tasks",
      chart: "list",
      x: 0,
      y: 0,
      w: 6,
      h: 3,
      status: "ready",
    };
    expect(withMobileFittedHeight(tasks)).toBe(tasks);
  });
});

function chartWidget(
  i: string,
  chart: CanvasWidget["chart"],
  x: number,
  y: number,
  w: number,
  h: number
): CanvasWidget {
  return { i, kind: "metric", metricId: i, chart, x, y, w, h, status: "ready" };
}

describe("gridStackNodeFromWidget", () => {
  it("keeps the stored pie size instead of collapsing to one column", () => {
    const node = gridStackNodeFromWidget(
      chartWidget("hr.headcountByDepartment", "pie", 4, 3, 4, 4),
      12
    );
    expect(node).toMatchObject({ id: "hr.headcountByDepartment", x: 4, y: 3, w: 4, h: 4 });
    expect(node.w).toBeGreaterThan(1);
  });
});

describe("planGridStackSync", () => {
  it("adds a new widget at its default size and leaves existing tiles registered", () => {
    const existing = chartWidget("hr.headcountByDepartment", "pie", 4, 3, 4, 4);
    const added = chartWidget("hr.presence-9", "bar", 0, 7, 6, 5);
    const plan = planGridStackSync([existing.i], [existing, added], 12);

    expect(plan.remove).toEqual([]);
    expect(plan.add).toEqual([
      expect.objectContaining({ id: added.i, w: 6, h: 5, x: 0, y: 7 }),
    ]);
    expect(plan.update).toEqual([
      expect.objectContaining({ id: existing.i, w: 4, h: 4, x: 4, y: 3 }),
    ]);
  });
});
