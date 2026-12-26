"use client";

import { NativeSelect } from "@/components/ui/native-select";
import type { ChartType } from "@/lib/dashboard/metric-types";

const CHART_LABEL_KEY: Record<ChartType, string> = {
  kpi: "dashboard.builder.chart.kpi",
  pie: "dashboard.builder.chart.pie",
  bar: "dashboard.builder.chart.bar",
  column: "dashboard.builder.chart.column",
  list: "dashboard.builder.chart.list",
  grid: "dashboard.builder.chart.grid",
};

type DashboardWidgetChartSelectProps = {
  value: ChartType;
  supportedCharts: ChartType[];
  ariaLabel: string;
  onChange: (chart: ChartType) => void;
  t: (key: string) => string;
};

/** Chart-Typ im Widget-Header — shadcn NativeSelect wie in Form-Dialogen (Border nur am select). */
export function DashboardWidgetChartSelect({
  value,
  supportedCharts,
  ariaLabel,
  onChange,
  t,
}: DashboardWidgetChartSelectProps) {
  return (
    <NativeSelect
      size="sm"
      value={value}
      onChange={(event) => onChange(event.target.value as ChartType)}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      aria-label={ariaLabel}
      className="w-auto min-w-[9rem] shrink-0"
    >
      {supportedCharts.map((chart) => (
        <option key={chart} value={chart}>
          {t(CHART_LABEL_KEY[chart])}
        </option>
      ))}
    </NativeSelect>
  );
}
