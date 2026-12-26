"use client";

/**
 * Säulendiagramm auf shadcn/ui-Chart-Basis (Recharts).
 * Für Zeitreihen und kategoriale Verteilungen – eine Serie, ein Farbton (--chart-1),
 * dezentes Raster, Tooltip standardmäßig aktiv.
 */

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export type ColumnPoint = {
  label: string;
  value: number;
  /** Explizite Farbe (Hex oder CSS-Var). Standard ist --chart-1 (eine Serie = ein Farbton). */
  color?: string;
};

export function ColumnChart({
  points,
  emptyLabel = "Keine Daten",
}: {
  points: ColumnPoint[];
  emptyLabel?: string;
}) {
  const max = points.reduce((m, p) => Math.max(m, p.value), 0);

  if (points.length === 0 || max === 0) {
    return (
      <div className="flex h-full min-h-24 items-center rounded-md bg-[var(--shell-muted-bg)] p-4 text-sm text-[var(--shell-text-secondary)]">
        {emptyLabel}
      </div>
    );
  }

  const data = points.map((p) => ({
    ...p,
    fill: p.color ?? "var(--chart-1)",
  }));

  return (
    <ChartContainer
      config={{ value: {} }}
      className="aspect-auto h-full min-h-32 w-full"
    >
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={6}
          fontSize={11}
          interval="preserveStartEnd"
          tickFormatter={(v: string) => (v.length > 10 ? `${v.slice(0, 9)}…` : v)}
        />
        <YAxis hide />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <span className="w-full text-right font-mono font-medium tabular-nums text-foreground">
                  {Number(value).toLocaleString()}
                </span>
              )}
            />
          }
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}>
          {data.map((p, i) => (
            <Cell key={`${p.label}-${i}`} fill={p.fill} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
