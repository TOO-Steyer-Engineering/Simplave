"use client";

/**
 * Donut-Diagramm auf shadcn/ui-Chart-Basis (Recharts).
 * Exakte Darstellung realer Werte; Farben aus den --chart-Tokens in fester Reihenfolge,
 * 2px Flächenabstand zwischen Segmenten, Tooltip standardmäßig aktiv.
 */

import type * as React from "react";

import Link from "next/link";
import { Cell, Pie, PieChart } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export type DonutSegment = {
  label: string;
  value: number;
  /** Explizite Farbe (Hex oder CSS-Var). Wird sonst aus den --chart-Tokens vergeben. */
  color?: string;
  /** Optionaler Filter-/Drilldown-Link auf der Legendenzeile. */
  href?: string;
};

/** Feste kategoriale Reihenfolge – Tokens aus globals.css (hell + dunkel validiert). */
export const CHART_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
] as const;

export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  ariaLabel,
  emptyLabel = "Keine Daten",
  size = 140,
  strokeWidth = 5,
}: {
  segments: DonutSegment[];
  centerValue?: string | number;
  /** Optionaler sichtbarer Text unter der Zahl im Donut-Zentrum. */
  centerLabel?: string;
  /** Barrierefreies Label für das Diagramm (falls kein sichtbares centerLabel gesetzt ist). */
  ariaLabel?: string;
  emptyLabel?: string;
  size?: number;
  strokeWidth?: number;
}) {
  const usable = segments.filter((s) => s.value > 0);
  const total = usable.reduce((sum, s) => sum + s.value, 0);
  const withColor = usable.map((s, i) => ({
    ...s,
    color: s.color ?? CHART_PALETTE[i % CHART_PALETTE.length],
  }));

  void strokeWidth; // Ringdicke skaliert jetzt prozentual mit der Donut-Größe.

  const computedCenterValue = centerValue ?? (total > 0 ? total : null);

  const donut = (
    <div
      className="relative size-24 shrink-0 @[17rem]:h-(--donut-size) @[17rem]:w-(--donut-size)"
      style={{ "--donut-size": `${size}px` } as React.CSSProperties}
      role="img"
      aria-label={ariaLabel ?? centerLabel ?? "Diagramm"}
    >
      {total > 0 ? (
        <ChartContainer
          config={{ value: {} }}
          className="aspect-square h-full w-full"
          initialDimension={{ width: size, height: size }}
        >
          <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
            <Pie
              data={withColor}
              dataKey="value"
              nameKey="label"
              innerRadius="72%"
              outerRadius="96%"
              startAngle={90}
              endAngle={-270}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {withColor.map((s, i) => (
                <Cell key={`${s.label}-${i}`} fill={s.color} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
      ) : (
        <div
          className="h-full w-full rounded-full border-[12px] border-[var(--shell-border-subtle)] @[17rem]:border-[16px]"
          aria-hidden
        />
      )}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {computedCenterValue != null ? (
          <span className="text-lg font-bold text-[var(--shell-text-primary)] @[17rem]:text-2xl">
            {computedCenterValue}
          </span>
        ) : null}
        {centerLabel ? (
          <span className="px-2 text-xs text-[var(--shell-text-secondary)]">{centerLabel}</span>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="@container flex h-full w-full min-h-0 items-center justify-center">
      <div className="flex min-h-0 max-h-full w-full max-w-full flex-col items-center justify-center gap-3 @[17rem]:w-auto @[17rem]:flex-row @[17rem]:items-center @[17rem]:gap-5">
        {donut}
        <ul className="min-h-0 w-full min-w-0 max-w-[12rem] space-y-1 overflow-y-auto @[17rem]:w-auto @[17rem]:flex-1">
          {withColor.length === 0 ? (
            <li className="text-sm text-[var(--shell-text-secondary)]">{emptyLabel}</li>
          ) : (
            withColor.map((s, i) => {
              const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
              const rowClass = "flex items-center gap-2 text-sm";
              const body = (
                <>
                  <span
                    className="size-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: s.color }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-[var(--shell-text-secondary)]">{s.label}</span>
                  <span className="shrink-0 font-medium text-[var(--shell-text-primary)]">{s.value}</span>
                  <span className="w-9 shrink-0 text-right text-xs text-[var(--shell-text-secondary)]">{pct}%</span>
                </>
              );
              return (
                <li key={`${s.label}-legend-${i}`}>
                  {s.href ? (
                    <Link href={s.href} className={`${rowClass} rounded-sm hover:bg-[var(--shell-muted-bg)]`}>
                      {body}
                    </Link>
                  ) : (
                    <div className={rowClass}>{body}</div>
                  )}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
