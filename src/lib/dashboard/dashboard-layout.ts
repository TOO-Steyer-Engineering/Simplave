import type { ChartType, MetricDefinition } from "./metric-types";
import { chartIsValidForKind } from "./metric-types";
import type { PanelDefinition } from "./panel-catalog";
import { isPanelChart } from "./panel-catalog";

export const DASHBOARD_GRID_COLS = 12;
/** Zeilenhöhe in px – muss mit `GridCanvas` cellHeight übereinstimmen. */
export const DASHBOARD_ROW_HEIGHT = 56;
/** Abstand zwischen Kacheln in px – muss mit GridStack `margin` übereinstimmen. */
export const DASHBOARD_GRID_MARGIN = 16;
export const LAYOUT_VERSION = 3;

export type WidgetKind = "metric" | "panel";

export type WidgetSizeConstraints = {
  w: number;
  h: number;
  minW: number;
  maxW: number;
  minH: number;
  maxH: number;
};

export type WidgetConfig = {
  /** Grid-Item-Key (stabil). */
  i: string;
  kind: WidgetKind;
  /** Gesetzt bei kind=metric */
  metricId?: string;
  /** Gesetzt bei kind=panel */
  panelId?: string;
  chart: ChartType;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type LayoutEnvelope = {
  v: number;
  widgets: WidgetConfig[];
};

const METRIC_CHART_TYPES: ChartType[] = ["kpi", "pie", "bar", "column"];
const PANEL_CHART_TYPES: ChartType[] = ["list", "grid"];

function isMetricChartType(value: unknown): value is ChartType {
  return typeof value === "string" && (METRIC_CHART_TYPES as string[]).includes(value);
}

function isPanelChartType(value: unknown): value is ChartType {
  return typeof value === "string" && (PANEL_CHART_TYPES as string[]).includes(value);
}

export function sizeConstraintsForWidget(
  kind: WidgetKind,
  chart: ChartType,
  panelId?: string
): WidgetSizeConstraints {
  if (kind === "panel") {
    if (panelId === "panel.punchClock") {
      return { w: 4, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 6 };
    }
    switch (chart) {
      case "grid":
        return { w: 8, h: 2, minW: 4, maxW: 12, minH: 2, maxH: 6 };
      case "list":
      default:
        return { w: 6, h: 3, minW: 3, maxW: 12, minH: 2, maxH: 10 };
    }
  }

  switch (chart) {
    case "kpi":
      return { w: 3, h: 1, minW: 2, maxW: 3, minH: 1, maxH: 2 };
    case "pie":
      return { w: 4, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 8 };
    case "bar":
      return { w: 6, h: 5, minW: 4, maxW: 12, minH: 4, maxH: 6 };
    case "column":
      return { w: 6, h: 5, minW: 4, maxW: 12, minH: 4, maxH: 6 };
    default:
      return { w: 4, h: 5, minW: 3, maxW: 8, minH: 4, maxH: 6 };
  }
}

/** @deprecated Nutze sizeConstraintsForWidget */
export function sizeConstraintsForChart(chart: ChartType): WidgetSizeConstraints {
  if (isPanelChart(chart)) return sizeConstraintsForWidget("panel", chart);
  return sizeConstraintsForWidget("metric", chart);
}

export function defaultSizeForWidget(
  kind: WidgetKind,
  chart: ChartType,
  panelId?: string
): { w: number; h: number } {
  const { w, h } = sizeConstraintsForWidget(kind, chart, panelId);
  return { w, h };
}

export function defaultSizeForChart(chart: ChartType): { w: number; h: number } {
  if (isPanelChart(chart)) return defaultSizeForWidget("panel", chart);
  return defaultSizeForWidget("metric", chart);
}

export function normalizeWidgetDimensions(
  kind: WidgetKind,
  chart: ChartType,
  w: number,
  h: number,
  panelId?: string
): { w: number; h: number } {
  const c = sizeConstraintsForWidget(kind, chart, panelId);
  return {
    w: clampInt(w, c.minW, c.maxW, c.w),
    h: clampInt(h, c.minH, c.maxH, c.h),
  };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? Math.round(value) : Number.parseInt(String(value), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

type LegacyWidget = Partial<WidgetConfig> & { metricId?: string };

function normalizeLegacyWidget(candidate: LegacyWidget): LegacyWidget {
  if (candidate.kind === "panel" || candidate.panelId) return candidate;
  if (candidate.metricId?.startsWith("panel.")) {
    return {
      ...candidate,
      kind: "panel",
      panelId: candidate.metricId,
      metricId: undefined,
    };
  }
  return { ...candidate, kind: candidate.kind ?? "metric" };
}

/**
 * Validiert das gespeicherte Layout gegen erlaubte Metriken und Panels.
 */
export function parseLayout(
  raw: unknown,
  allowedMetrics: MetricDefinition[],
  allowedPanels: PanelDefinition[] = []
): WidgetConfig[] {
  const allowedMetricById = new Map(allowedMetrics.map((m) => [m.id, m]));
  const allowedPanelById = new Map(allowedPanels.map((p) => [p.id, p]));
  const envelope = (raw ?? {}) as Partial<LayoutEnvelope>;
  const widgets = Array.isArray(envelope.widgets) ? envelope.widgets : [];
  const result: WidgetConfig[] = [];
  const usedKeys = new Set<string>();

  for (const widget of widgets) {
    if (!widget || typeof widget !== "object") continue;
    const candidate = normalizeLegacyWidget(widget as LegacyWidget);

    if (candidate.kind === "panel") {
      const panelId = typeof candidate.panelId === "string" ? candidate.panelId : "";
      const panel = allowedPanelById.get(panelId as PanelDefinition["id"]);
      if (!panel) continue;

      let chart: ChartType = isPanelChartType(candidate.chart) ? candidate.chart : panel.defaultChart;
      if (!panel.supportedCharts.includes(chart)) chart = panel.defaultChart;

      let key = typeof candidate.i === "string" && candidate.i ? candidate.i : `${panelId}-${result.length}`;
      while (usedKeys.has(key)) key = `${key}_`;
      usedKeys.add(key);

      const size = defaultSizeForWidget("panel", chart, panelId);
      const rawW = clampInt(candidate.w, 1, DASHBOARD_GRID_COLS, size.w);
      const rawH = clampInt(candidate.h, 1, 24, size.h);
      const { w, h } = normalizeWidgetDimensions("panel", chart, rawW, rawH, panelId);
      result.push({
        i: key,
        kind: "panel",
        panelId,
        chart,
        x: clampInt(candidate.x, 0, DASHBOARD_GRID_COLS - 1, 0),
        y: clampInt(candidate.y, 0, 10000, 0),
        w,
        h,
      });
      continue;
    }

    const metricId = typeof candidate.metricId === "string" ? candidate.metricId : "";
    const metric = allowedMetricById.get(metricId);
    if (!metric) continue;

    let chart: ChartType = isMetricChartType(candidate.chart) ? candidate.chart : metric.defaultChart;
    if (!chartIsValidForKind(metric.kind, chart) || !metric.supportedCharts.includes(chart)) {
      chart = metric.defaultChart;
    }

    let key = typeof candidate.i === "string" && candidate.i ? candidate.i : `${metricId}-${result.length}`;
    while (usedKeys.has(key)) key = `${key}_`;
    usedKeys.add(key);

    const size = defaultSizeForWidget("metric", chart);
    const rawW = clampInt(candidate.w, 1, DASHBOARD_GRID_COLS, size.w);
    const rawH = clampInt(candidate.h, 1, 24, size.h);
    const { w, h } = normalizeWidgetDimensions("metric", chart, rawW, rawH);
    result.push({
      i: key,
      kind: "metric",
      metricId,
      chart,
      x: clampInt(candidate.x, 0, DASHBOARD_GRID_COLS - 1, 0),
      y: clampInt(candidate.y, 0, 10000, 0),
      w,
      h,
    });
  }

  return result;
}

export function serializeLayout(widgets: WidgetConfig[]): LayoutEnvelope {
  return { v: LAYOUT_VERSION, widgets };
}

type StartCandidate =
  | { kind: "metric"; metricId: string; chart: ChartType }
  | { kind: "panel"; panelId: string; chart: ChartType };

type StartSlot = { x: number; w: number; h: number };

const START_TOP_SLOTS: StartSlot[] = [
  { x: 0, w: 6, h: 3 },
  { x: 6, w: 6, h: 3 },
];

const START_BOTTOM_SLOTS: StartSlot[] = [
  { x: 0, w: 4, h: 4 },
  { x: 4, w: 4, h: 4 },
  { x: 8, w: 4, h: 4 },
];

function placeStartBand(items: StartCandidate[], slots: StartSlot[], y: number): WidgetConfig[] {
  return items.map((item, idx) => {
    const slot = slots[idx]!;
    const id = item.kind === "panel" ? item.panelId : item.metricId;
    return {
      i: id,
      kind: item.kind,
      ...(item.kind === "panel" ? { panelId: item.panelId } : { metricId: item.metricId }),
      chart: item.chart,
      x: slot.x,
      y,
      w: slot.w,
      h: slot.h,
    };
  });
}

/**
 * Start-Board für Accounts ohne gespeichertes Layout: zwei Halbe oben, drei Drittel unten.
 */
export function buildDefaultLayout(
  allowedMetrics: MetricDefinition[],
  allowedPanels: PanelDefinition[] = []
): WidgetConfig[] {
  const byMetricId = new Map(allowedMetrics.map((m) => [m.id, m]));
  const byPanelId = new Map(allowedPanels.map((p) => [p.id, p]));

  const takePanel = (id: PanelDefinition["id"]): StartCandidate | null => {
    const panel = byPanelId.get(id);
    if (!panel) return null;
    return { kind: "panel", panelId: panel.id, chart: panel.defaultChart };
  };
  const takeMetric = (id: string): StartCandidate | null => {
    const metric = byMetricId.get(id);
    if (!metric) return null;
    return { kind: "metric", metricId: metric.id, chart: metric.defaultChart };
  };

  const top = [takePanel("panel.actionStrip"), takePanel("panel.tasks")].filter(
    (item): item is StartCandidate => item !== null
  );
  const bottom = [
    takeMetric("hr.presence"),
    takeMetric("hr.headcountByDepartment"),
    takePanel("panel.agenda"),
  ].filter((item): item is StartCandidate => item !== null);

  return [
    ...placeStartBand(top, START_TOP_SLOTS, 0),
    ...placeStartBand(bottom, START_BOTTOM_SLOTS, top.length === 0 ? 0 : 3),
  ];
}
