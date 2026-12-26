"use client";

import { useState } from "react";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { DashboardWidgetChartSelect } from "./DashboardWidgetChartSelect";
import type { ChartType } from "@/lib/dashboard/metric-types";
import { PunchClockWidgetBody } from "./PunchClockWidgetBody";
import {
  PunchClockDayTotalContext,
  usePunchClockDayTotal,
} from "./punch-clock-widget-context";

function PunchClockDayTotalBadge() {
  const dayTotal = usePunchClockDayTotal();
  return (
    <span className="shrink-0 tabular-nums text-sm font-medium text-[var(--shell-text-secondary)]">
      {dayTotal}
    </span>
  );
}

export function PunchClockWidget({
  title,
  chart,
  supportedCharts,
  editMode,
  onChangeChart,
  onRemove,
}: {
  title: string;
  chart: ChartType;
  supportedCharts: ChartType[];
  editMode: boolean;
  onChangeChart: (chart: ChartType) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const isMobile = useIsMobile();
  const [dayTotal, setDayTotal] = useState("00:00");

  return (
    <PunchClockDayTotalContext.Provider value={dayTotal}>
      <div
        className={cn(
          "flex flex-col overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]",
          isMobile ? "h-auto" : "h-full",
        )}
      >
        <div
          className={`flex items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-4 py-2.5 ${
            editMode ? "widget-drag-handle cursor-move bg-[var(--shell-muted-bg)]" : ""
          }`}
        >
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--shell-text-primary)]">
            {title}
          </h3>
          <PunchClockDayTotalBadge />
          {editMode ? (
            <div className="flex shrink-0 items-center gap-1.5">
              {supportedCharts.length > 1 ? (
                <DashboardWidgetChartSelect
                  value={chart}
                  supportedCharts={supportedCharts}
                  ariaLabel={t("dashboard.builder.layoutType")}
                  onChange={onChangeChart}
                  t={t}
                />
              ) : null}
              <button
                type="button"
                onClick={onRemove}
                onMouseDown={(e) => e.stopPropagation()}
                aria-label={t("dashboard.builder.remove")}
                className="ui-status ui-status--bad"
              >
                ×
              </button>
            </div>
          ) : null}
        </div>

        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col p-4",
            isMobile ? "overflow-visible" : "overflow-hidden",
          )}
        >
          <PunchClockWidgetBody onDayTotalChange={setDayTotal} />
        </div>
      </div>
    </PunchClockDayTotalContext.Provider>
  );
}
