"use client";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import type { ChartType } from "@/lib/dashboard/metric-types";
import {
  resolvePanelWidgetData,
  type DashboardPanelContext,
  type PanelData,
} from "@/lib/dashboard/panel-types";
import { ActionStripWidgetBody } from "./ActionStripWidgetBody";
import { TasksWidgetBody } from "./TasksWidgetBody";
import { PunchClockWidget } from "./PunchClockWidget";
import { LeaveRequestWidgetBody } from "./LeaveRequestWidgetBody";
import { AgendaWidgetBody } from "./AgendaWidgetBody";
import { DashboardWidgetChartSelect } from "./DashboardWidgetChartSelect";

export function PanelWidgetCard({
  panelId,
  title,
  chart,
  supportedCharts,
  editMode,
  panelData,
  panelContext,
  compact,
  onChangeChart,
  onRemove,
}: {
  panelId: string;
  title: string;
  chart: ChartType;
  supportedCharts: ChartType[];
  editMode: boolean;
  panelData?: PanelData;
  panelContext: DashboardPanelContext;
  compact?: boolean;
  onChangeChart: (chart: ChartType) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const isMobile = useIsMobile();
  const data = resolvePanelWidgetData(panelId, panelContext, panelData);

  if (data?.kind === "punchClock") {
    return (
      <PunchClockWidget
        title={title}
        chart={chart}
        supportedCharts={supportedCharts}
        editMode={editMode}
        onChangeChart={onChangeChart}
        onRemove={onRemove}
      />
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
        className={`flex items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-4 py-2.5 ${
          editMode ? "widget-drag-handle cursor-move bg-[var(--shell-muted-bg)]" : ""
        }`}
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

      <div className={cn("min-h-0 flex-1 p-4", isMobile ? "overflow-visible" : "overflow-auto")}>
        {!data ? null : data.kind === "actionStrip" ? (
          <ActionStripWidgetBody items={data.items} layout={chart} />
        ) : data.kind === "tasks" ? (
          <TasksWidgetBody
            tasks={data.tasks}
            assigneeOptions={panelContext.assigneeOptions}
            currentUserId={panelContext.currentUserId}
            layout={chart}
            compact={compact}
          />
        ) : data.kind === "leaveRequest" ? (
          <LeaveRequestWidgetBody />
        ) : (
          <AgendaWidgetBody />
        )}
      </div>
    </div>
  );
}
