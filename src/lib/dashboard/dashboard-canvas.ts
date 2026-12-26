import type { ChartType, MetricData } from "@/lib/dashboard/metric-types";
import type { DashboardPanelContext, PanelData } from "@/lib/dashboard/panel-types";
import { buildPanelData } from "@/lib/dashboard/panel-types";
import {
  normalizeWidgetDimensions,
  sizeConstraintsForWidget,
  type WidgetConfig,
  type WidgetKind,
} from "@/lib/dashboard/dashboard-layout";

export type GridStackNodeLayout = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW: number;
  maxW: number;
  minH: number;
  maxH: number;
};

export function gridStackNodeFromWidget(
  widget: Pick<CanvasWidget, "i" | "x" | "y" | "w" | "h" | "kind" | "chart" | "panelId">,
  columns: 1 | 12
): GridStackNodeLayout {
  const constraints = sizeConstraintsForWidget(widget.kind, widget.chart, widget.panelId);
  return {
    id: widget.i,
    x: widget.x,
    y: widget.y,
    w: widget.w,
    h: canvasWidgetRows(widget),
    minW: constraints.minW,
    maxW: constraints.maxW,
    minH: constraints.minH,
    maxH: columns === 1 ? 10 : constraints.maxH,
  };
}

export function planGridStackSync(
  registeredIds: readonly string[],
  widgets: readonly Pick<CanvasWidget, "i" | "x" | "y" | "w" | "h" | "kind" | "chart" | "panelId">[],
  columns: 1 | 12
): {
  remove: string[];
  add: GridStackNodeLayout[];
  update: GridStackNodeLayout[];
} {
  const registered = new Set(registeredIds);
  const desired = widgets.map((widget) => gridStackNodeFromWidget(widget, columns));
  const desiredIds = new Set(desired.map((node) => node.id));
  return {
    remove: registeredIds.filter((id) => !desiredIds.has(id)),
    add: desired.filter((node) => !registered.has(node.id)),
    update: desired.filter((node) => registered.has(node.id)),
  };
}

export type LayoutCommitItem = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type CanvasWidget = {
  i: string;
  kind: WidgetKind;
  metricId?: string;
  panelId?: string;
  chart: ChartType;
  x: number;
  y: number;
  w: number;
  h: number;
  data?: MetricData;
  panelData?: PanelData;
  status: "ready" | "loading" | "error";
};

/** Skalare KPIs ohne Währungsliste passen in eine einzige Rasterzeile. */
export function isCompactKpi(widget: CanvasWidget): boolean {
  if (widget.chart !== "kpi") return false;
  if (widget.data?.kind === "scalar" && (widget.data.byCurrency?.length ?? 0) > 0) return false;
  return true;
}

export function canvasWidgetRows(widget: Pick<CanvasWidget, "h">): number {
  return Math.min(Math.max(Math.round(widget.h), 1), 10);
}

/**
 * Handy: „Was steht heute offen?“ so hoch wie der Inhalt, statt innen zu
 * scrollen. Raster = zwei Kacheln pro Zeile, Liste = eine Zeile je Punkt.
 */
export function mobileActionStripRows(itemCount: number, layout: ChartType): number {
  if (itemCount <= 0) return 2;
  const chipRows = layout === "list" ? itemCount : Math.ceil(itemCount / 2);
  return Math.min(10, Math.max(2, 1 + chipRows + (layout === "list" ? 0 : 1)));
}

export function withMobileFittedHeight(widget: CanvasWidget): CanvasWidget {
  if (widget.panelId !== "panel.actionStrip" || widget.panelData?.kind !== "actionStrip") {
    return widget;
  }
  const h = mobileActionStripRows(widget.panelData.items.length, widget.chart);
  return h === widget.h ? widget : { ...widget, h };
}

export function toCanvasWidgets(
  initialWidgets: Array<WidgetConfig & { data?: MetricData; panelData?: PanelData }>,
  panelContext: DashboardPanelContext
): CanvasWidget[] {
  return initialWidgets.map((w) => {
    const size = normalizeWidgetDimensions(w.kind, w.chart, w.w, w.h, w.panelId);
    const isPanel = w.kind === "panel";
    return {
      i: w.i,
      kind: w.kind,
      metricId: w.metricId,
      panelId: w.panelId,
      chart: w.chart,
      x: w.x,
      y: w.y,
      w: size.w,
      h: size.h,
      data: w.data,
      panelData:
        w.panelData ??
        (isPanel && w.panelId ? buildPanelData(w.panelId, panelContext) ?? undefined : undefined),
      status: isPanel || w.data ? "ready" : "loading",
    };
  });
}
