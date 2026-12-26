/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CanvasWidget } from "@/lib/dashboard/dashboard-canvas";
import type { DashboardPanelContext } from "@/lib/dashboard/panel-types";

const destroy = vi.fn();
const makeWidget = vi.fn();
const update = vi.fn();
const removeWidget = vi.fn();
const updateOptions = vi.fn();
const on = vi.fn();
const off = vi.fn();
const save = vi.fn(() => []);

type MockNode = { id: string; el: HTMLElement; x: number; y: number; w: number; h: number };

const nodes: MockNode[] = [];

vi.mock("gridstack/dist/gridstack.min.css", () => ({}));
vi.mock("gridstack", () => ({
  GridStack: {
    init: vi.fn((_opts: unknown, el: HTMLElement) => {
      const grid = {
        engine: { nodes },
        el,
        destroy,
        makeWidget: (itemEl: HTMLElement, opts: { id: string; x: number; y: number; w: number; h: number }) => {
          makeWidget(itemEl, opts);
          nodes.push({
            id: opts.id,
            el: itemEl,
            x: opts.x,
            y: opts.y,
            w: opts.w,
            h: opts.h,
          });
          return itemEl;
        },
        update: (itemEl: HTMLElement, opts: { x?: number; y?: number; w?: number; h?: number }) => {
          update(itemEl, opts);
          const node = nodes.find((item) => item.el === itemEl);
          if (node) Object.assign(node, opts);
        },
        removeWidget: (itemEl: HTMLElement, ...rest: unknown[]) => {
          removeWidget(itemEl, ...rest);
          const index = nodes.findIndex((item) => item.el === itemEl);
          if (index >= 0) nodes.splice(index, 1);
        },
        updateOptions,
        on,
        off,
        save,
      };
      for (const child of Array.from(el.querySelectorAll<HTMLElement>(".grid-stack-item"))) {
        const id = child.getAttribute("gs-id") ?? "";
        if (!id || nodes.some((node) => node.id === id)) continue;
        nodes.push({
          id,
          el: child,
          x: Number(child.getAttribute("gs-x") ?? 0),
          y: Number(child.getAttribute("gs-y") ?? 0),
          w: Number(child.getAttribute("gs-w") ?? 1),
          h: Number(child.getAttribute("gs-h") ?? 1),
        });
      }
      return grid;
    }),
  },
}));

vi.mock("../WidgetCard", () => ({
  WidgetCard: () => <div>metric-card</div>,
}));
vi.mock("../PanelWidgetCard", () => ({
  PanelWidgetCard: () => <div>panel-card</div>,
}));

import GridCanvas from "../GridCanvas";

const panelContext: DashboardPanelContext = {
  currentUserId: "u1",
  employeeId: null,
  assigneeOptions: [],
  canAssignToOthers: false,
  actionItems: [],
  tasks: [],
};

function pieWidget(i: string, x: number): CanvasWidget {
  return {
    i,
    kind: "metric",
    metricId: i,
    chart: "pie",
    x,
    y: 3,
    w: 4,
    h: 4,
    status: "ready",
  };
}

const canvasProps = {
  editMode: true,
  columns: 12 as const,
  maxRow: 0,
  cellHeight: 72,
  metricMetaById: {},
  panelMetaById: {},
  panelContext,
  resolveTitle: (key: string) => key,
  onLayoutChange: () => {},
  onChangeChart: () => {},
  onRemove: () => {},
};

describe("GridCanvas add widget", () => {
  beforeEach(() => {
    nodes.length = 0;
    destroy.mockClear();
    makeWidget.mockClear();
    update.mockClear();
    removeWidget.mockClear();
  });

  it("hält bestehende Kacheln auf ihrer Größe und zerstört das Raster nicht neu", () => {
    const existing = pieWidget("hr.headcountByDepartment", 4);
    const added = pieWidget("finance.revenue-1", 0);
    added.y = 7;

    const { rerender } = render(<GridCanvas {...canvasProps} widgets={[existing]} />);
    const destroysAfterMount = destroy.mock.calls.length;

    rerender(<GridCanvas {...canvasProps} widgets={[existing, added]} />);

    expect(destroy.mock.calls.length).toBe(destroysAfterMount);
    const existingNode = nodes.find((node) => node.id === existing.i);
    expect(existingNode?.w).toBe(4);
    expect(existingNode?.h).toBe(4);
    const addedCall = makeWidget.mock.calls.find(([, opts]) => opts.id === added.i);
    expect(addedCall?.[1]).toEqual(expect.objectContaining({ w: 4, h: 4, x: 0, y: 7 }));
  });
});
