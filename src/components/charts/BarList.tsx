"use client";

/**
 * Horizontale Balkenliste auf shadcn/ui-Chart-Basis (Recharts).
 * Für „Was steht offen?" – schneller visueller Vergleich realer Zähler.
 * Optionaler Link pro Zeile (Klick auf den Balken) und Ton-Farben.
 */

import * as React from "react";

import { useRouter } from "next/navigation";
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export type BarTone = "neutral" | "info" | "warning" | "critical" | "good";

export type BarItem = {
  label: string;
  value: number;
  href?: string;
  tone?: BarTone;
  /** Explizite Balkenfarbe (Hex oder CSS-Var). Hat Vorrang vor `tone`. */
  color?: string;
  /** Optionale Zusatzzeile im Tooltip (z. B. Beträge je Währung). */
  hint?: string;
};

/** Ton → Chart-Token (hell + dunkel validiert); Statusfarben bleiben Status. */
const TONE_BAR: Record<BarTone, string> = {
  neutral: "var(--chart-1)",
  info: "var(--chart-1)",
  warning: "var(--chart-3)",
  critical: "var(--chart-6)",
  good: "var(--chart-4)",
};

const ROW_HEIGHT = 36;

/** Y-Achsen-Breite proportional zur Containerbreite, damit schmale Widgets nicht gequetscht werden. */
function useResponsiveAxisWidth(fallback = 120) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [axisWidth, setAxisWidth] = React.useState(fallback);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setAxisWidth(Math.round(Math.min(130, Math.max(64, w * 0.3))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, axisWidth };
}

export function BarList({
  items,
  emptyLabel = "Keine offenen Punkte",
}: {
  items: BarItem[];
  emptyLabel?: string;
}) {
  const router = useRouter();
  const { ref, axisWidth } = useResponsiveAxisWidth();
  const max = items.reduce((m, it) => Math.max(m, it.value), 0);

  if (items.length === 0 || max === 0) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-[var(--shell-muted-bg)] p-4 text-sm text-[var(--shell-text-secondary)]">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: TONE_BAR.good }}
          aria-hidden
        />
        {emptyLabel}
      </div>
    );
  }

  const data = items.map((it) => ({
    ...it,
    fill: it.color ?? TONE_BAR[it.tone ?? "neutral"],
  }));
  const maxLabelChars = Math.max(8, Math.floor(axisWidth / 7));

  return (
    <ChartContainer
      ref={ref}
      config={{ value: {} }}
      className="aspect-auto w-full"
      style={{ height: items.length * ROW_HEIGHT + 8 }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 40, bottom: 4, left: 0 }}
        barCategoryGap="30%"
      >
        <XAxis type="number" dataKey="value" hide />
        <YAxis
          dataKey="label"
          type="category"
          tickLine={false}
          axisLine={false}
          width={axisWidth}
          tickFormatter={(v: string) =>
            v.length > maxLabelChars ? `${v.slice(0, maxLabelChars - 1)}…` : v
          }
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => {
                const hint = (item?.payload as { hint?: string } | undefined)?.hint;
                return (
                  <div className="flex w-full flex-col items-end gap-0.5">
                    <span className="font-mono font-medium tabular-nums text-foreground">
                      {Number(value).toLocaleString()}
                    </span>
                    {hint ? <span className="text-muted-foreground">{hint}</span> : null}
                  </div>
                );
              }}
            />
          }
        />
        <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((it, i) => (
            <Cell
              key={`${it.label}-${i}`}
              fill={it.fill}
              cursor={it.href ? "pointer" : undefined}
              onClick={it.href ? () => router.push(it.href as string) : undefined}
            />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            offset={8}
            className="fill-[var(--shell-text-primary)]"
            fontSize={12}
            fontWeight={600}
            formatter={(value: React.ReactNode) => Number(value).toLocaleString()}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
