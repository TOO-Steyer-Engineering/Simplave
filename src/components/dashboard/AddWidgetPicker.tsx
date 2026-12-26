"use client";

import { Check } from "lucide-react";
import { CloseButton } from "@/components/ui/close-button";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { ChartType, MetricDomain, MetricMeta } from "@/lib/dashboard/metric-types";
import type { PanelMeta } from "@/lib/dashboard/panel-catalog";
import { cn } from "@/lib/utils";

const DOMAIN_LABEL_KEY: Record<MetricDomain, string> = {
  projects: "dashboard.metrics.domain.projects",
  finance: "dashboard.metrics.domain.finance",
  hr: "dashboard.metrics.domain.hr",
  crm: "dashboard.metrics.domain.crm",
};

const CHART_LABEL_KEY: Record<ChartType, string> = {
  kpi: "dashboard.builder.chart.kpi",
  pie: "dashboard.builder.chart.pie",
  bar: "dashboard.builder.chart.bar",
  column: "dashboard.builder.chart.column",
  list: "dashboard.builder.chart.list",
  grid: "dashboard.builder.chart.grid",
};

const DOMAIN_ORDER: MetricDomain[] = ["projects", "finance", "hr", "crm"];

/** Diagrammtypen, mit denen ein Eintrag bereits auf dem Dashboard liegt. */
export type ActiveChartsById = Record<string, ChartType[]>;

export function AddWidgetPicker({
  availableMetrics,
  availablePanels,
  activeMetricCharts = {},
  activePanelCharts = {},
  onAddMetric,
  onAddPanel,
  onClose,
  embedded = false,
}: {
  availableMetrics: MetricMeta[];
  availablePanels: PanelMeta[];
  activeMetricCharts?: ActiveChartsById;
  activePanelCharts?: ActiveChartsById;
  onAddMetric: (metricId: string, chart: ChartType) => void;
  onAddPanel: (panelId: string, chart: ChartType) => void;
  onClose: () => void;
  embedded?: boolean;
}) {
  const t = useT();

  const grouped = DOMAIN_ORDER.map((domain) => ({
    domain,
    metrics: availableMetrics.filter((m) => m.domain === domain),
  })).filter((g) => g.metrics.length > 0);

  const hasContent = grouped.length > 0 || availablePanels.length > 0;

  function renderItem(
    id: string,
    labelKey: string,
    supportedCharts: ChartType[],
    activeCharts: ChartType[] | undefined,
    onAdd: (id: string, chart: ChartType) => void
  ) {
    const isActive = (activeCharts?.length ?? 0) > 0;
    return (
      <li
        key={id}
        className={cn(
          "rounded-[5px] border px-2.5 py-2",
          isActive
            ? "border-[var(--theme-card-accent-border,var(--shell-border-subtle))] bg-[var(--shell-muted-bg)]/60"
            : "border-[var(--shell-border-subtle)]"
        )}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm text-[var(--shell-text-primary)]">{t(labelKey)}</span>
          {isActive ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--shell-text-secondary)]">
              <Check className="size-3.5" aria-hidden />
              {t("dashboard.builder.alreadyAdded")}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {supportedCharts.map((chart) => {
            const chartActive = activeCharts?.includes(chart) ?? false;
            return (
              <Button
                key={chart}
                type="button"
                variant={chartActive ? "secondary" : "outline"}
                size="xs"
                title={chartActive ? t("dashboard.builder.alreadyAdded") : undefined}
                onClick={() => onAdd(id, chart)}
              >
                {chartActive ? <Check className="size-3" aria-hidden /> : "+"} {t(CHART_LABEL_KEY[chart])}
              </Button>
            );
          })}
        </div>
      </li>
    );
  }

  return (
    <div
      className={
        embedded
          ? "max-h-[70vh] overflow-auto p-3"
          : "absolute right-0 z-30 mt-2 max-h-[70vh] w-80 overflow-auto rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 shadow-lg"
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("dashboard.builder.pickerTitle")}
        </h3>
        <CloseButton onClick={onClose} aria-label={t("dashboard.builder.close")} />
      </div>

      {!hasContent ? (
        <p className="px-1 py-2 text-sm text-[var(--shell-text-secondary)]">
          {t("dashboard.builder.pickerEmpty")}
        </p>
      ) : (
        <div className="space-y-3">
          {availablePanels.length > 0 ? (
            <div>
              <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
                {t("dashboard.builder.pickerPanels")}
              </p>
              <ul className="space-y-1.5">
                {availablePanels.map((p) =>
                  renderItem(p.id, p.labelKey, p.supportedCharts, activePanelCharts[p.id], onAddPanel)
                )}
              </ul>
            </div>
          ) : null}

          {grouped.map((g) => (
            <div key={g.domain}>
              <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
                {t(DOMAIN_LABEL_KEY[g.domain])}
              </p>
              <ul className="space-y-1.5">
                {g.metrics.map((m) =>
                  renderItem(m.id, m.labelKey, m.supportedCharts, activeMetricCharts[m.id], onAddMetric)
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
