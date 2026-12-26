import { DonutChart } from "@/components/charts/DonutChart";
import { BarList, type BarItem } from "@/components/charts/BarList";
import { ColumnChart, type ColumnPoint } from "@/components/charts/ColumnChart";
import { KpiStat } from "@/components/charts/KpiStat";
import type { ChartType, MetricData } from "@/lib/dashboard/metric-types";

/**
 * Bildet (Datenform, gewählter Diagrammtyp) auf die passende Chart-Komponente ab.
 * Fällt auf eine sinnvolle Darstellung zurück, wenn der Typ nicht passt.
 */
export function WidgetRenderer({
  data,
  chart,
  compact,
  emptyLabel,
}: {
  data: MetricData;
  chart: ChartType;
  compact?: boolean;
  emptyLabel: string;
}) {
  if (data.kind === "scalar") {
    return <KpiStat value={data.value} unit={data.unit} byCurrency={data.byCurrency} compact={compact} />;
  }

  if (data.kind === "breakdown") {
    const segments = data.segments;
    if (chart === "bar") {
      const items: BarItem[] = segments.map((s) => ({ label: s.label, value: s.value, color: s.color }));
      return <BarList items={items} emptyLabel={emptyLabel} />;
    }
    if (chart === "column") {
      const points: ColumnPoint[] = segments.map((s) => ({ label: s.label, value: s.value, color: s.color }));
      return <ColumnChart points={points} emptyLabel={emptyLabel} />;
    }
    // default: pie
    return <DonutChart segments={segments} emptyLabel={emptyLabel} size={compact ? 120 : 140} />;
  }

  // timeseries
  const points = data.points;
  if (chart === "bar") {
    const items: BarItem[] = points.map((p) => ({ label: p.label, value: p.value, tone: "info" }));
    return <BarList items={items} emptyLabel={emptyLabel} />;
  }
  return <ColumnChart points={points} emptyLabel={emptyLabel} />;
}
