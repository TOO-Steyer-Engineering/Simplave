"use client";

import { useEffect, useLayoutEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import { GridStack } from "gridstack";
import "gridstack/dist/gridstack.min.css";
import { WidgetCard } from "./WidgetCard";
import { PanelWidgetCard } from "./PanelWidgetCard";
import {
  DASHBOARD_GRID_MARGIN,
  sizeConstraintsForWidget,
} from "@/lib/dashboard/dashboard-layout";
import {
  canvasWidgetRows,
  planGridStackSync,
  type CanvasWidget,
  type GridStackNodeLayout,
  type LayoutCommitItem,
} from "@/lib/dashboard/dashboard-canvas";
import type { ChartType, MetricMeta } from "@/lib/dashboard/metric-types";
import type { PanelMeta } from "@/lib/dashboard/panel-catalog";
import type { DashboardPanelContext } from "@/lib/dashboard/panel-types";

export type { CanvasWidget, LayoutCommitItem };

function registeredGridIds(grid: GridStack): string[] {
  return grid.engine.nodes
    .map((node) => (typeof node.id === "string" ? node.id : ""))
    .filter((id) => id.length > 0);
}

function itemElementById(container: HTMLElement, id: string): HTMLElement | null {
  for (const child of Array.from(container.querySelectorAll<HTMLElement>(".grid-stack-item"))) {
    if (child.getAttribute("gs-id") === id) return child;
  }
  return null;
}

function syncGridStackItems(
  grid: GridStack,
  container: HTMLElement,
  widgets: CanvasWidget[],
  columns: 1 | 12
): void {
  const plan = planGridStackSync(registeredGridIds(grid), widgets, columns);
  for (const id of plan.remove) {
    const node = grid.engine.nodes.find((item) => item.id === id);
    if (node?.el) grid.removeWidget(node.el, false, false);
  }
  for (const node of plan.add) {
    const el = itemElementById(container, node.id);
    if (el) grid.makeWidget(el, node);
  }
  for (const node of plan.update) {
    applyGridNodeLayout(grid, node);
  }
}

function applyGridNodeLayout(grid: GridStack, node: GridStackNodeLayout): void {
  const existing = grid.engine.nodes.find((item) => item.id === node.id);
  if (!existing?.el) return;
  if (
    existing.x === node.x &&
    existing.y === node.y &&
    existing.w === node.w &&
    existing.h === node.h
  ) {
    return;
  }
  grid.update(existing.el, node);
}

function renderWidgetCard(
  w: CanvasWidget,
  ctx: {
    editMode: boolean;
    metricMetaById: Record<string, MetricMeta>;
    panelMetaById: Record<string, PanelMeta>;
    panelContext: DashboardPanelContext;
    resolveTitle: (labelKey: string) => string;
    onChangeChart: (i: string, chart: ChartType) => void;
    onRemove: (i: string) => void;
  }
): ReactNode {
  if (w.kind === "panel" && w.panelId) {
    const meta = ctx.panelMetaById[w.panelId];
    return (
      <PanelWidgetCard
        panelId={w.panelId}
        title={meta ? ctx.resolveTitle(meta.labelKey) : w.panelId}
        chart={w.chart}
        supportedCharts={meta?.supportedCharts ?? [w.chart]}
        editMode={ctx.editMode}
        panelData={w.panelData}
        panelContext={ctx.panelContext}
        compact={canvasWidgetRows(w) <= 2}
        onChangeChart={(chart) => ctx.onChangeChart(w.i, chart)}
        onRemove={() => ctx.onRemove(w.i)}
      />
    );
  }

  const metricId = w.metricId ?? "";
  const meta = ctx.metricMetaById[metricId];
  return (
    <WidgetCard
      title={meta ? ctx.resolveTitle(meta.labelKey) : metricId}
      chart={w.chart}
      supportedCharts={meta?.supportedCharts ?? [w.chart]}
      editMode={ctx.editMode}
      data={w.data}
      loading={w.status === "loading"}
      error={w.status === "error"}
      onChangeChart={(chart) => ctx.onChangeChart(w.i, chart)}
      onRemove={() => ctx.onRemove(w.i)}
    />
  );
}

export default function GridCanvas({
  widgets,
  editMode,
  columns,
  maxRow,
  cellHeight,
  metricMetaById,
  panelMetaById,
  panelContext,
  resolveTitle,
  onLayoutChange,
  readLiveLayoutRef,
  onChangeChart,
  onRemove,
}: {
  widgets: CanvasWidget[];
  editMode: boolean;
  columns: 1 | 12;
  maxRow: number;
  cellHeight: number;
  metricMetaById: Record<string, MetricMeta>;
  panelMetaById: Record<string, PanelMeta>;
  panelContext: DashboardPanelContext;
  resolveTitle: (labelKey: string) => string;
  onLayoutChange: (layout: LayoutCommitItem[]) => void;
  readLiveLayoutRef?: MutableRefObject<(() => LayoutCommitItem[]) | null>;
  onChangeChart: (i: string, chart: ChartType) => void;
  onRemove: (i: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<GridStack | null>(null);
  const onLayoutChangeRef = useRef(onLayoutChange);
  onLayoutChangeRef.current = onLayoutChange;
  const editModeRef = useRef(editMode);
  editModeRef.current = editMode;
  const maxRowRef = useRef(maxRow);
  maxRowRef.current = maxRow;
  const cellHeightRef = useRef(cellHeight);
  cellHeightRef.current = cellHeight;

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const grid = GridStack.init(
      {
        column: columns,
        cellHeight: cellHeightRef.current,
        margin: DASHBOARD_GRID_MARGIN,
        float: true,
        animate: true,
        staticGrid: !editModeRef.current,
        ...(columns === 12 && maxRowRef.current > 0
          ? { minRow: maxRowRef.current, maxRow: maxRowRef.current }
          : { minRow: 0, maxRow: 0 }),
        draggable: { handle: ".widget-drag-handle" },
        resizable: { handles: "se" },
      },
      el
    );
    if (!grid) return;
    gridRef.current = grid;

    const readLayout = (): LayoutCommitItem[] => {
      if (columns !== 12) return [];
      const saved = grid.save(false);
      if (!Array.isArray(saved)) return [];
      return saved
        .filter((node): node is { id: string; x?: number; y?: number; w?: number; h?: number } =>
          typeof node.id === "string" && node.id.length > 0
        )
        .map((node) => ({
          i: node.id,
          x: node.x ?? 0,
          y: node.y ?? 0,
          w: node.w ?? 1,
          h: node.h ?? 1,
        }));
    };
    const commit = () => {
      const layout = readLayout();
      if (layout.length === 0) return;
      onLayoutChangeRef.current(layout);
    };
    if (readLiveLayoutRef) readLiveLayoutRef.current = readLayout;
    grid.on("dragstop", commit);
    grid.on("resizestop", commit);

    return () => {
      if (readLiveLayoutRef) readLiveLayoutRef.current = null;
      grid.off("dragstop");
      grid.off("resizestop");
      grid.destroy(false);
      gridRef.current = null;
    };
  }, [columns]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.updateOptions({
      staticGrid: !editMode,
      cellHeight,
      ...(columns === 12 && maxRow > 0 ? { minRow: maxRow, maxRow } : { minRow: 0, maxRow: 0 }),
    });
  }, [editMode, maxRow, columns, cellHeight]);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    const el = containerRef.current;
    if (!grid || !el) return;
    syncGridStackItems(grid, el, widgets, columns);
  }, [widgets, columns]);

  const cardCtx = {
    editMode,
    metricMetaById,
    panelMetaById,
    panelContext,
    resolveTitle,
    onChangeChart,
    onRemove,
  };

  return (
    <div ref={containerRef} className="grid-stack dashboard-grid-stack">
      {widgets.map((widget) => {
        const constraints = sizeConstraintsForWidget(widget.kind, widget.chart, widget.panelId);
        const h = canvasWidgetRows(widget);
        const maxH = columns === 1 ? 10 : constraints.maxH;
        return (
          <div
            key={widget.i}
            className="grid-stack-item"
            gs-id={widget.i}
            gs-x={widget.x}
            gs-y={widget.y}
            gs-w={widget.w}
            gs-h={h}
            gs-min-w={constraints.minW}
            gs-max-w={constraints.maxW}
            gs-min-h={constraints.minH}
            gs-max-h={maxH}
          >
            <div className="grid-stack-item-content">{renderWidgetCard(widget, cardCtx)}</div>
          </div>
        );
      })}
    </div>
  );
}
