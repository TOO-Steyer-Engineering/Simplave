"use client";

/**
 * FBUX-01: KPI-Kachel für Finance-/Banking-Reporting — aligned mit Overview-Dashboards (ui-stat-card).
 */

import { cn } from "@/lib/utils";

type Variant = "default" | "success" | "warning" | "error";

const valueToneClass: Record<Variant, string> = {
  default: "",
  success: "text-[var(--status-ok-fg)]",
  warning: "text-[var(--status-warn-fg)]",
  error: "text-[var(--status-bad-fg)]",
};

type Props = {
  label: string;
  value: number | string;
  variant?: Variant;
};

const KPI_CARD_CLASS =
  "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";

export function ReportingKpiCard({ label, value, variant = "default" }: Props) {
  return (
    <div className={KPI_CARD_CLASS}>
      <span className="ui-stat-card-label line-clamp-2">{label}</span>
      <p className={cn("ui-stat-card-value mt-2 text-xl leading-none", valueToneClass[variant])}>
        {value}
      </p>
    </div>
  );
}
