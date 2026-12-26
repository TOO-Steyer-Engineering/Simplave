"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useT } from "@/i18n/useT";
import { useIsMobile, useMaxWidth, useSimplaveLayout } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { MOBILE_SCROLL_END_SPACER_CLASS } from "@/lib/ui/mobile-viewport";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";
import type { ChartType, MetricData, MetricMeta } from "@/lib/dashboard/metric-types";
import type { PanelMeta } from "@/lib/dashboard/panel-catalog";
import type { DashboardPanelContext, PanelData } from "@/lib/dashboard/panel-types";
import { buildPanelData } from "@/lib/dashboard/panel-types";
import {
  DASHBOARD_GRID_COLS,
  DASHBOARD_GRID_MARGIN,
  DASHBOARD_ROW_HEIGHT,
  defaultSizeForWidget,
  type WidgetConfig,
} from "@/lib/dashboard/dashboard-layout";
import { findFirstFit, rectsOverlap } from "@/lib/dashboard/dashboard-grid-geometry";
import { saveDashboardLayout, resetDashboardLayout } from "@/app/(main)/dashboard/_actions/dashboard-layout";
import { PageShellHeader } from "@/components/shell/PageShellHeader";
import { SHELL_HEADER_CHROME_BUTTON_CLASS } from "@/components/shell/ShellCreateMenu";
import { useShellMainHeaderSlot } from "@/components/shell/ShellMainHeaderSlot";
import { DashboardPageHeader } from "@/app/(main)/dashboard/DashboardPageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AddWidgetPicker, type ActiveChartsById } from "./AddWidgetPicker";
import { DashboardGridSkeleton } from "@/components/ui/loading-skeletons";
import {
  canvasWidgetRows,
  toCanvasWidgets,
  withMobileFittedHeight,
  type CanvasWidget,
  type LayoutCommitItem,
} from "@/lib/dashboard/dashboard-canvas";

function isStaleChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("Loading chunk") || message.includes("ChunkLoadError");
}

function loadGridCanvas() {
  return import("./GridCanvas").catch((error: unknown) => {
    if (typeof window !== "undefined" && isStaleChunkLoadError(error)) {
      const key = "easyerp:grid-canvas-chunk-reload";
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
        return new Promise<typeof import("./GridCanvas")>(() => {});
      }
      sessionStorage.removeItem(key);
    }
    throw error;
  });
}

const GridCanvas = dynamic(() => loadGridCanvas(), {
  loading: () => <DashboardGridSkeleton />,
});

export type InitialWidget = WidgetConfig & {
  data?: MetricData;
  panelData?: PanelData;
};

const DEFAULT_CELL_HEIGHT = DASHBOARD_ROW_HEIGHT + DASHBOARD_GRID_MARGIN;

function addHeight(
  kind: CanvasWidget["kind"],
  chart: ChartType,
  panelId?: string
): { w: number; h: number } {
  return defaultSizeForWidget(kind, chart, panelId);
}

function fitsAt(
  items: CanvasWidget[],
  ignoreId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  maxRow: number
): boolean {
  if (x < 0 || y < 0 || x + w > cols) return false;
  if (maxRow > 0 && y + h > maxRow) return false;
  const candidate = { x, y, w, h };
  return !items.some((item) => item.i !== ignoreId && rectsOverlap(candidate, item));
}

export function DashboardGrid({
  title,
  initialWidgets,
  availableMetrics,
  availablePanels,
  panelContext,
}: {
  title: string;
  initialWidgets: InitialWidget[];
  availableMetrics: MetricMeta[];
  availablePanels: PanelMeta[];
  panelContext: DashboardPanelContext;
}) {
  const t = useT();
  const [isPending, startTransition] = useTransition();
  const isNarrow = useMaxWidth(1024);
  const isDesktop = !isNarrow;
  const isMobile = useIsMobile();
  const simplaveDesktop = useSimplaveLayout() === "desktop";
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;

  const metricMetaById = useMemo(() => {
    const map: Record<string, MetricMeta> = {};
    for (const m of availableMetrics) map[m.id] = m;
    return map;
  }, [availableMetrics]);

  const panelMetaById = useMemo(() => {
    const map: Record<string, PanelMeta> = {};
    for (const p of availablePanels) map[p.id] = p;
    return map;
  }, [availablePanels]);

  const [widgets, setWidgets] = useState<CanvasWidget[]>(() =>
    toCanvasWidgets(initialWidgets, panelContext)
  );
  const [editMode, setEditMode] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notice, setNotice] = useState<"boardFull" | "resizeBlocked" | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const widgetsRef = useRef(widgets);
  widgetsRef.current = widgets;
  const readLiveLayoutRef = useRef<(() => LayoutCommitItem[]) | null>(null);
  useLockShellScroll(!isDesktop, rootRef);

  const columns: 1 | 12 = isDesktop ? 12 : 1;

  const resolveTitle = useCallback((labelKey: string) => t(labelKey), [t]);

  const activeMetricCharts = useMemo(() => {
    const map: ActiveChartsById = {};
    for (const w of widgets) {
      if (w.kind === "metric" && w.metricId) (map[w.metricId] ??= []).push(w.chart);
    }
    return map;
  }, [widgets]);

  const activePanelCharts = useMemo(() => {
    const map: ActiveChartsById = {};
    for (const w of widgets) {
      if (w.kind === "panel" && w.panelId) (map[w.panelId] ??= []).push(w.chart);
    }
    return map;
  }, [widgets]);

  const gridWidgets = useMemo(() => {
    return isDesktop ? widgets : widgets.map(withMobileFittedHeight);
  }, [isDesktop, widgets]);

  useEffect(() => {
    if (isMobile) setEditMode(false);
  }, [isMobile]);

  const fetchMetricData = useCallback(async (key: string, metricId: string) => {
    try {
      const res = await fetch("/api/dashboard/metric", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ metricId }),
      });
      if (!res.ok) throw new Error("load-failed");
      const json = (await res.json()) as { data: MetricData };
      setWidgets((prev) =>
        prev.map((w) => (w.i === key ? { ...w, data: json.data, status: "ready" } : w))
      );
    } catch {
      setWidgets((prev) => prev.map((w) => (w.i === key ? { ...w, status: "error" } : w)));
    }
  }, []);

  const placeOrReject = useCallback(
    (w: number, h: number) => {
      return findFirstFit(
        widgets.map((item) => ({ ...item, h: canvasWidgetRows(item) })),
        w,
        h,
        DASHBOARD_GRID_COLS,
        0
      );
    },
    [widgets]
  );

  const handleAddMetric = useCallback(
    (metricId: string, chart: ChartType) => {
      const size = addHeight("metric", chart);
      const fit = placeOrReject(size.w, size.h);
      setPickerOpen(false);
      if (!fit) {
        setNotice("boardFull");
        return;
      }
      const key = `${metricId}-${Date.now()}`;
      setWidgets((prev) => [
        ...prev,
        {
          i: key,
          kind: "metric",
          metricId,
          chart,
          x: fit.x,
          y: fit.y,
          w: size.w,
          h: size.h,
          status: "loading",
        },
      ]);
      setNotice(null);
      void fetchMetricData(key, metricId);
    },
    [placeOrReject, fetchMetricData]
  );

  const handleAddPanel = useCallback(
    (panelId: string, chart: ChartType) => {
      const size = addHeight("panel", chart, panelId);
      const fit = placeOrReject(size.w, size.h);
      setPickerOpen(false);
      if (!fit) {
        setNotice("boardFull");
        return;
      }
      const key = `${panelId}-${Date.now()}`;
      const panelData = buildPanelData(panelId, panelContext) ?? undefined;
      setWidgets((prev) => [
        ...prev,
        {
          i: key,
          kind: "panel",
          panelId,
          chart,
          x: fit.x,
          y: fit.y,
          w: size.w,
          h: size.h,
          panelData,
          status: "ready",
        },
      ]);
      setNotice(null);
    },
    [placeOrReject, panelContext]
  );

  const handleRemove = useCallback((key: string) => {
    setWidgets((prev) => prev.filter((w) => w.i !== key));
    setNotice(null);
  }, []);

  const handleChangeChart = useCallback(
    (key: string, chart: ChartType) => {
      const current = widgets.find((w) => w.i === key);
      if (!current) return;
      const size = addHeight(current.kind, chart, current.panelId);
      const others = widgets.filter((w) => w.i !== key);
      const keep = fitsAt(others, key, current.x, current.y, size.w, size.h, DASHBOARD_GRID_COLS, 0);
      const fit = keep
        ? { x: current.x, y: current.y }
        : findFirstFit(
            others.map((item) => ({ ...item, h: canvasWidgetRows(item) })),
            size.w,
            size.h,
            DASHBOARD_GRID_COLS,
            0,
            key
          );
      if (!fit) {
        if (isDesktop) {
          setNotice("resizeBlocked");
          return;
        }
      }
      const nextPos = fit ?? { x: current.x, y: current.y };
      setWidgets((prev) =>
        prev.map((w) => (w.i === key ? { ...w, chart, w: size.w, h: size.h, x: nextPos.x, y: nextPos.y } : w))
      );
      setNotice(null);
    },
    [widgets, isDesktop]
  );

  const applyLayoutCommit = useCallback((layout: LayoutCommitItem[]) => {
    const byId = new Map(layout.map((item) => [item.i, item]));
    const prev = widgetsRef.current;
    let changed = false;
    const next = prev.map((w) => {
      const item = byId.get(w.i);
      if (!item) return w;
      if (item.x === w.x && item.y === w.y && item.w === w.w && item.h === w.h) return w;
      changed = true;
      return { ...w, x: item.x, y: item.y, w: item.w, h: item.h };
    });
    if (!changed) return prev;
    widgetsRef.current = next;
    setWidgets(next);
    return next;
  }, []);

  const handleLayoutChange = useCallback(
    (layout: LayoutCommitItem[]) => {
      applyLayoutCommit(layout);
    },
    [applyLayoutCommit]
  );

  const persistLayout = useCallback(async () => {
    const live = readLiveLayoutRef.current?.();
    const current = live && live.length > 0 ? applyLayoutCommit(live) : widgetsRef.current;
    const payload: WidgetConfig[] = current.map((w) => ({
      i: w.i,
      kind: w.kind,
      metricId: w.metricId,
      panelId: w.panelId,
      chart: w.chart,
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
    }));
    const result = await saveDashboardLayout(payload);
    return result.ok;
  }, [applyLayoutCommit]);

  const handleDone = useCallback(() => {
    startTransition(async () => {
      const ok = await persistLayout();
      if (!ok) return;
      setEditMode(false);
      setPickerOpen(false);
    });
  }, [persistLayout]);

  const handleReset = useCallback(() => {
    startTransition(async () => {
      const result = await resetDashboardLayout();
      if (!result.ok) return;
      window.location.reload();
    });
  }, []);

  const customizeButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(SHELL_HEADER_CHROME_BUTTON_CLASS, tapRow)}
      onClick={() => setEditMode(true)}
    >
      {t("dashboard.builder.customize")}
    </Button>
  );

  useShellMainHeaderSlot(!isMobile && !simplaveDesktop && !editMode ? customizeButton : null);

  const headerActions = editMode ? (
    <ButtonGroup>
      <ButtonGroup>
        <DropdownMenu open={pickerOpen} onOpenChange={setPickerOpen}>
          <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" className={tapRow} />}>
            {t("dashboard.builder.addWidget")}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom" sideOffset={4} className="w-80 p-0">
            <AddWidgetPicker
              embedded
              availableMetrics={availableMetrics}
              availablePanels={availablePanels}
              activeMetricCharts={activeMetricCharts}
              activePanelCharts={activePanelCharts}
              onAddMetric={handleAddMetric}
              onAddPanel={handleAddPanel}
              onClose={() => setPickerOpen(false)}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>
      <ButtonGroup>
        <Button type="button" variant="outline" size="sm" className={tapRow} onClick={handleReset} disabled={isPending}>
          {t("dashboard.builder.reset")}
        </Button>
        <Button type="button" variant="default" size="sm" className={tapRow} onClick={handleDone} disabled={isPending}>
          {t("dashboard.builder.done")}
        </Button>
      </ButtonGroup>
    </ButtonGroup>
  ) : null;

  return (
    <div
      ref={rootRef}
      data-dashboard-scroll="fill"
      className={`dashboard-overview-charts flex flex-col ${
        isDesktop ? "flex-1 lg:min-h-full" : "min-h-0 flex-1 overflow-y-auto overscroll-none"
      }`}
    >
      {simplaveDesktop ? (
        <DashboardPageHeader trailing={editMode ? headerActions : customizeButton} />
      ) : null}
      {editMode && !simplaveDesktop ? <PageShellHeader title={title} trailing={headerActions} /> : null}

      <div className={isMobile ? undefined : "flex flex-1 flex-col"}>
      {notice ? (
        <p className="mb-3 text-sm text-[var(--shell-text-secondary)]" role="status">
          {t(`dashboard.builder.${notice}`)}
        </p>
      ) : null}

      {widgets.length === 0 ? (
        <div className="rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] p-10 text-center text-sm text-[var(--shell-text-secondary)]">
          {t("dashboard.builder.emptyHint")}
        </div>
      ) : (
        <div className="flex flex-col">
          <div
            ref={canvasRef}
            data-dashboard-grid-canvas
            className={`flex flex-col ${
              /* Shell p-2 (8) + GridStack-Außenmargin (16) — Offset nur Desktop. */
              isDesktop ? "-m-2" : ""
            } ${
              editMode ? "rounded-[5px] bg-[var(--shell-muted-bg)]/40 ring-1 ring-[var(--shell-border-subtle)]" : ""
            }`}
          >
            {gridWidgets.length > 0 ? (
              <GridCanvas
                widgets={gridWidgets}
                editMode={editMode}
                columns={columns}
                maxRow={0}
                cellHeight={DEFAULT_CELL_HEIGHT}
                metricMetaById={metricMetaById}
                panelMetaById={panelMetaById}
                panelContext={panelContext}
                resolveTitle={resolveTitle}
                onLayoutChange={handleLayoutChange}
                readLiveLayoutRef={readLiveLayoutRef}
                onChangeChart={handleChangeChart}
                onRemove={handleRemove}
              />
            ) : null}
          </div>
        </div>
      )}
      {!isDesktop ? (
        <div data-mobile-scroll-end aria-hidden className={MOBILE_SCROLL_END_SPACER_CLASS} />
      ) : null}
      </div>
    </div>
  );
}
