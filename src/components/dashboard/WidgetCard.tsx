"use client";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ChartWidgetSkeleton, KpiWidgetSkeleton } from "@/components/ui/loading-skeletons";
import { WidgetRenderer } from "./WidgetRenderer";
import { DashboardWidgetChartSelect } from "./DashboardWidgetChartSelect";
import type { ChartType, MetricData } from "@/lib/dashboard/metric-types";

export function WidgetCard({
  title,
  chart,
  supportedCharts,
  editMode,
  data,
  loading,
  error,
  onChangeChart,
  onRemove,
}: {
  title: string;
  chart: ChartType;
  supportedCharts: ChartType[];
  editMode: boolean;
  data?: MetricData;
  loading?: boolean;
  error?: boolean;
  onChangeChart: (chart: ChartType) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const isMobile = useIsMobile();

  // Skalare KPIs ohne Währungsliste: kompakte Kachel ohne eigene Kopfzeile
  // (halbe Box) – in Ansicht UND Editor identisch (WYSIWYG). Im
  // Bearbeiten-Modus ist die ganze Kachel der Drag-Handle.
  const compactKpi =
    chart === "kpi" &&
    !(data?.kind === "scalar" && (data.byCurrency?.length ?? 0) > 0);

  if (compactKpi) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-2 overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-3 py-2",
          isMobile ? "h-auto" : "h-full",
          editMode ? "widget-drag-handle cursor-move" : "",
        )}
      >
        <h3
          title={title}
          className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--shell-text-secondary)]"
        >
          {title}
        </h3>
        {loading ? (
          <KpiWidgetSkeleton />
        ) : error ? (
          <span className="shrink-0 text-xs text-[var(--status-bad-fg)]">
            {t("dashboard.builder.loadError")}
          </span>
        ) : data?.kind === "scalar" ? (
          <span className="flex shrink-0 items-baseline gap-1">
            <span className="text-xl font-bold text-[var(--shell-text-primary)]">{data.value}</span>
            {data.unit ? (
              <span className="text-xs text-[var(--shell-text-secondary)]">{data.unit}</span>
            ) : null}
          </span>
        ) : null}
        {editMode ? (
          <button
            type="button"
            onClick={onRemove}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label={t("dashboard.builder.remove")}
            title={t("dashboard.builder.remove")}
            className="ui-status ui-status--bad shrink-0"
          >
            ×
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]",
        isMobile ? "h-auto" : "h-full",
      )}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] ${
          chart === "kpi" ? "px-3 py-2" : "px-4 py-2.5"
        } ${editMode ? "widget-drag-handle cursor-move bg-[var(--shell-muted-bg)]" : ""}`}
      >
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--shell-text-primary)]">
          {title}
        </h3>
        {editMode ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {supportedCharts.length > 1 ? (
              <DashboardWidgetChartSelect
                value={chart}
                supportedCharts={supportedCharts}
                ariaLabel={t("dashboard.builder.chartType")}
                onChange={onChangeChart}
                t={t}
              />
            ) : null}
            <button
              type="button"
              onClick={onRemove}
              onMouseDown={(e) => e.stopPropagation()}
              aria-label={t("dashboard.builder.remove")}
              title={t("dashboard.builder.remove")}
              className="ui-status ui-status--bad"
            >
              ×
            </button>
          </div>
        ) : null}
      </div>

      <div
        className={`min-h-0 flex-1 overflow-hidden ${
          chart === "kpi" ? "p-3" : chart === "pie" ? "flex items-center justify-center p-4" : "p-4"
        }`}
      >
        {loading ? (
          <ChartWidgetSkeleton className="h-full" />
        ) : error ? (
          <div className="flex h-full items-center text-sm text-[var(--status-bad-fg)]">
            {t("dashboard.builder.loadError")}
          </div>
        ) : data ? (
          <WidgetRenderer
            data={data}
            chart={chart}
            compact={chart === "kpi"}
            emptyLabel={t("dashboard.overview.charts.empty")}
          />
        ) : null}
      </div>
    </div>
  );
}
