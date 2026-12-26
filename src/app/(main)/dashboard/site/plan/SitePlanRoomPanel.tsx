"use client";

import { Check, CircleDashed, ListChecks, LoaderCircle, PenLine, X } from "lucide-react";

import { useT } from "@/i18n/useT";
import type { SiteLogPhaseStatus } from "@/lib/projects/site-log-phase-progress";
import type { SitePlanItem } from "@/lib/site-field/site-plan-types";
import { focusTrade, type PlanRoom, type RoomTrade } from "@/lib/site-field/site-plan-rooms";
import { cn } from "@/lib/utils";

function PhaseIcon({ status }: { status: SiteLogPhaseStatus }) {
  if (status === "done") {
    return (
      <span className="flex size-6 items-center justify-center rounded-full bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)]">
        <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
      </span>
    );
  }
  if (status === "in_progress") {
    return (
      <span className="flex size-6 items-center justify-center rounded-full bg-[var(--theme-tint)] text-[var(--theme-ink)]">
        <LoaderCircle className="size-3.5" strokeWidth={2} aria-hidden />
      </span>
    );
  }
  return (
    <span className="flex size-6 items-center justify-center text-[var(--shell-text-muted)]">
      <CircleDashed className="size-5" strokeWidth={1.5} aria-hidden />
    </span>
  );
}

export function SitePlanRoomPanel({
  room,
  tradeFilter,
  focusSectionId,
  onFocusSection,
  phaseStatus,
  canWritePhases,
  onTogglePhase,
  items,
  itemNumbers,
  formatDay,
  formatTime,
  canCapture,
  onCapture,
  onClose,
}: {
  room: PlanRoom;
  tradeFilter: string | null;
  focusSectionId: string | null;
  onFocusSection: (sectionId: string) => void;
  phaseStatus: (phaseId: string, fallback: SiteLogPhaseStatus) => SiteLogPhaseStatus;
  canWritePhases: boolean;
  onTogglePhase: (phaseId: string, current: SiteLogPhaseStatus) => void;
  items: SitePlanItem[];
  itemNumbers: Map<string, number>;
  formatDay: (iso: string) => string;
  formatTime: (iso: string) => string;
  canCapture: boolean;
  onCapture: (action: "note" | "task", trade: RoomTrade | null) => void;
  onClose?: () => void;
}) {
  const t = useT();
  const focus =
    room.trades.find((trade) => trade.sectionId === focusSectionId) ?? focusTrade(room, tradeFilter);
  const others = room.trades.filter((trade) => trade !== focus);
  const doneCount = focus ? focus.phases.filter((p) => phaseStatus(p.id, p.status) === "done").length : 0;

  return (
    <div data-site-plan-room className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-[family-name:var(--font-heading)] text-lg font-semibold">{room.name}</h2>
          {focus ? (
            <p className="truncate text-sm text-[var(--shell-text-secondary)]">
              {[focus.trade ?? t("sitePlan.noTrade"), focus.contractor].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
        {onClose ? (
          <button
            type="button"
            aria-label={t("sitePlan.closeRoom")}
            className="-mt-1 -mr-1 flex size-10 shrink-0 items-center justify-center rounded-[5px] text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]"
            onClick={onClose}
          >
            <X className="size-5" strokeWidth={1.5} />
          </button>
        ) : null}
      </div>

      {focus ? (
        <div>
          <p className="mb-1 text-xs text-[var(--shell-text-secondary)]">
            {t("sitePlan.phasesDone", { done: String(doneCount), total: String(focus.phases.length) })}
            {canWritePhases && focus.phases.length > 0 ? ` · ${t("sitePlan.tapToTick")}` : ""}
          </p>
          {focus.phases.length === 0 ? (
            <p className="text-sm text-[var(--shell-text-secondary)]">{t("sitePlan.noPhases")}</p>
          ) : (
            <ul className="divide-y divide-[var(--shell-border-subtle)]">
              {focus.phases.map((phase) => {
                const status = phaseStatus(phase.id, phase.status);
                return (
                  <li key={phase.id}>
                    <button
                      type="button"
                      data-site-plan-phase={status}
                      disabled={!canWritePhases}
                      aria-label={`${phase.name}: ${t(`sitePlan.status.${status}`)}`}
                      className="flex min-h-11 w-full items-center gap-3 py-1.5 text-left text-sm disabled:cursor-default"
                      onClick={() => onTogglePhase(phase.id, status)}
                    >
                      <PhaseIcon status={status} />
                      <span className={cn("min-w-0 flex-1 truncate", status === "done" && "text-[var(--shell-text-secondary)]")}>
                        {phase.name}
                      </span>
                      <span className="shrink-0 text-xs text-[var(--shell-text-secondary)]">
                        {status === "done" && phase.completed_at
                          ? formatDay(phase.completed_at)
                          : t(`sitePlan.status.${status}`)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      {others.length > 0 ? (
        <div>
          <h3 className="mb-1 text-[11px] font-semibold tracking-[0.08em] text-[var(--shell-text-muted)] uppercase">
            {t("sitePlan.otherTrades")}
          </h3>
          <ul className="flex flex-col gap-1">
            {others.map((trade) => {
              const done = trade.phases.filter((p) => phaseStatus(p.id, p.status) === "done").length;
              return (
                <li key={trade.sectionId}>
                  <button
                    type="button"
                    className="flex h-10 w-full items-center gap-2 rounded-[5px] px-2 text-sm hover:bg-[var(--shell-nav-hover-bg)]"
                    onClick={() => onFocusSection(trade.sectionId)}
                  >
                    <span className="min-w-0 flex-1 truncate text-left">
                      {trade.trade ?? t("sitePlan.noTrade")}
                      {trade.contractor ? (
                        <span className="text-[var(--shell-text-secondary)]"> · {trade.contractor}</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--shell-text-secondary)]">
                      {done}/{trade.phases.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div>
        <h3 className="mb-1 text-[11px] font-semibold tracking-[0.08em] text-[var(--shell-text-muted)] uppercase">
          {t("sitePlan.recentHere")}
        </h3>
        {items.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("sitePlan.nothingHere")}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {items.slice(0, 8).map((item) => (
              <li key={`${item.kind}:${item.id}`} className="flex items-start gap-2 text-sm">
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center bg-[var(--theme-ink)] text-[10px] font-semibold text-white",
                    item.kind === "task" ? "rounded-[4px]" : "rounded-full",
                  )}
                  aria-hidden
                >
                  {itemNumbers.get(`${item.kind}:${item.id}`) ?? ""}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mr-1.5 text-xs text-[var(--shell-text-secondary)] tabular-nums">
                    {item.kind === "task"
                      ? item.dueDate
                        ? t("sitePlan.taskDue", { date: formatDay(item.dueDate) })
                        : t("sitePlan.task")
                      : formatTime(item.at)}
                  </span>
                  <span className="break-words">{item.text || t("sitePlan.photoOnly")}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {canCapture ? (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            data-site-plan-capture="note"
            className="flex h-11 items-center justify-center gap-2 rounded-[5px] border border-[var(--shell-border-strong)] text-sm font-medium"
            onClick={() => onCapture("note", focus)}
          >
            <PenLine className="size-4" strokeWidth={1.5} aria-hidden />
            {t("sitePlan.entryHere")}
          </button>
          <button
            type="button"
            data-site-plan-capture="task"
            className="flex h-11 items-center justify-center gap-2 rounded-[5px] bg-[var(--theme-button-primary-bg)] text-sm font-medium text-[var(--fg-on-accent)]"
            onClick={() => onCapture("task", focus)}
          >
            <ListChecks className="size-4" strokeWidth={1.5} aria-hidden />
            {t("sitePlan.taskHere")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
