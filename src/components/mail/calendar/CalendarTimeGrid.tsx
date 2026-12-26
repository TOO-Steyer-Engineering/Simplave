"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import {
  GRID_DAY_HEIGHT_PX,
  GRID_HOURS,
  GRID_INITIAL_SCROLL_HOUR,
  HOUR_HEIGHT_PX,
  formatTimeZoneLabel,
  isoWeekNumber,
  layoutDayEvents,
  shiftEventRange,
  slotFromOffsetY,
} from "@/lib/mail/calendar-grid";
import {
  type CalendarView,
  formatPeriodLabel,
  getCalendarRange,
  navigateFocusDate,
  startOfWeekMonday,
} from "@/lib/mail/calendar-utils";
import type { CalendarEventListItem } from "./CalendarEventList";

type Props = {
  view: CalendarView;
  focusDate: Date;
  events: CalendarEventListItem[];
  selectedEventId: string | null;
  showViewSwitch?: boolean;
  onViewChange: (view: CalendarView) => void;
  onFocusDateChange: (date: Date) => void;
  onSelect: (event: CalendarEventListItem) => void;
  onNewEvent?: (date: Date) => void;
  onMoveEvent?: (event: CalendarEventListItem, startsAt: string, endsAt: string) => void;
  canMoveEvent?: (event: CalendarEventListItem) => boolean;
};

function daysForView(view: CalendarView, focusDate: Date): Date[] {
  if (view === "day") {
    return [new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate())];
  }
  const start = startOfWeekMonday(focusDate);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

export function CalendarTimeGrid({
  view,
  focusDate,
  events,
  selectedEventId,
  showViewSwitch = false,
  onViewChange,
  onFocusDateChange,
  onSelect,
  onNewEvent,
  onMoveEvent,
  canMoveEvent,
}: Props) {
  const { t, locale } = useI18n();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const dragRef = React.useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const suppressClickRef = React.useRef(false);
  const [dragPreview, setDragPreview] = React.useState<{
    id: string;
    subject: string;
    color: string;
    x: number;
    y: number;
    dayKey: string | null;
    top: number;
    height: number;
    allDay: boolean;
  } | null>(null);
  const days = daysForView(view === "month" ? "week" : view, focusDate);
  const todayKey = new Date().toDateString();
  const period = formatPeriodLabel(view === "month" ? "week" : view, focusDate, locale);
  const weekLabel =
    view === "week" ? ` (${t("mail.calendar.weekNumber", { week: isoWeekNumber(focusDate) })})` : "";
  const timeZone = formatTimeZoneLabel(focusDate);

  React.useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTop = GRID_INITIAL_SCROLL_HOUR * HOUR_HEIGHT_PX;
  }, [view, focusDate]);

  const range = getCalendarRange(view === "month" ? "week" : view, focusDate);
  const inView = events.filter((event) => {
    const start = new Date(event.starts_at).getTime();
    return start >= range.from.getTime() && start < range.to.getTime();
  });

  const now = new Date();
  const nowTop = ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR_HEIGHT_PX;

  function beginDrag(pointer: React.PointerEvent, source: CalendarEventListItem) {
    if (!onMoveEvent || canMoveEvent?.(source) === false) return;
    if (pointer.button !== 0) return;
    dragRef.current = { id: source.id, x: pointer.clientX, y: pointer.clientY, moved: false };
    pointer.currentTarget.setPointerCapture(pointer.pointerId);
  }

  function ghostFromPointer(pointer: React.PointerEvent, source: CalendarEventListItem) {
    const hit = document.elementFromPoint(pointer.clientX, pointer.clientY);
    const column = hit?.closest<HTMLElement>("[data-calendar-day]");
    const dayKey = column?.getAttribute("data-calendar-day") ?? null;
    const slot = column?.getAttribute("data-calendar-slot");
    if (!column || !dayKey) return { dayKey: null, top: 0, height: 18, allDay: false };
    if (source.all_day) return { dayKey, top: 0, height: 0, allDay: true };
    if (slot !== "timed") return { dayKey: null, top: 0, height: 18, allDay: false };
    const day = new Date(dayKey);
    const nextStart = slotFromOffsetY(pointer.clientY - column.getBoundingClientRect().top, day);
    const durationMs = Math.max(
      new Date(source.ends_at).getTime() - new Date(source.starts_at).getTime(),
      15 * 60_000,
    );
    const minutes = nextStart.getHours() * 60 + nextStart.getMinutes();
    return {
      dayKey,
      top: (minutes / 60) * HOUR_HEIGHT_PX,
      height: Math.max((durationMs / 60_000 / 60) * HOUR_HEIGHT_PX, 18),
      allDay: false,
    };
  }

  function moveDrag(pointer: React.PointerEvent, source: CalendarEventListItem) {
    const drag = dragRef.current;
    if (!drag || drag.id !== source.id) return;
    if (Math.hypot(pointer.clientX - drag.x, pointer.clientY - drag.y) > 4) drag.moved = true;
    if (!drag.moved) return;
    const ghost = ghostFromPointer(pointer, source);
    setDragPreview({
      id: source.id,
      subject: source.subject,
      color: source.color || "#107C10",
      x: pointer.clientX,
      y: pointer.clientY,
      ...ghost,
    });
  }

  function endDrag(pointer: React.PointerEvent, source: CalendarEventListItem) {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragPreview(null);
    if (!drag || drag.id !== source.id || !drag.moved || !onMoveEvent) return;
    suppressClickRef.current = true;
    const hit = document.elementFromPoint(pointer.clientX, pointer.clientY);
    const column = hit?.closest<HTMLElement>("[data-calendar-day]");
    const dayIso = column?.getAttribute("data-calendar-day");
    if (!column || !dayIso) return;
    const day = new Date(dayIso);
    if (source.all_day) {
      const current = new Date(source.starts_at);
      if (
        current.getFullYear() === day.getFullYear() &&
        current.getMonth() === day.getMonth() &&
        current.getDate() === day.getDate()
      ) {
        return;
      }
    }
    const nextStart = source.all_day
      ? new Date(day.getFullYear(), day.getMonth(), day.getDate())
      : slotFromOffsetY(pointer.clientY - column.getBoundingClientRect().top, day);
    const shifted = shiftEventRange(source.starts_at, source.ends_at, nextStart);
    if (shifted.startsAt === new Date(source.starts_at).toISOString()) return;
    onMoveEvent(source, shifted.startsAt, shifted.endsAt);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[45px] shrink-0 items-center gap-2 border-b border-[var(--shell-border-subtle)] px-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("mail.calendar.previous")}
          onClick={() => onFocusDateChange(navigateFocusDate(view === "month" ? "week" : view, focusDate, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <p className="min-w-0 flex-1 truncate text-sm font-medium">
          {period}
          {weekLabel}
          <span className="ml-2 font-normal text-muted-foreground">{timeZone}</span>
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("mail.calendar.next")}
          onClick={() => onFocusDateChange(navigateFocusDate(view === "month" ? "week" : view, focusDate, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
      {showViewSwitch ? (
        <div className="grid shrink-0 grid-cols-3 gap-2 border-b border-[var(--shell-border-subtle)] px-3 py-2">
          {(["day", "week", "month"] as CalendarView[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onViewChange(item)}
              className={cn(
                `${MOBILE_TAP_SECONDARY_ROW_CLASS} rounded-[5px] border px-2 text-sm font-medium`,
                view === item
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              {t(`mail.calendar.${item}`)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid shrink-0 overflow-y-hidden border-b border-[var(--shell-border-subtle)] [scrollbar-gutter:stable]" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` }}>
        <div />
        {days.map((day) => {
          const isToday = day.toDateString() === todayKey;
          return (
            <div key={day.toISOString()} className="flex flex-col items-center px-1 py-1.5 text-center">
              <div className="text-[10px] uppercase text-muted-foreground">
                {day.toLocaleDateString(locale, { weekday: "short" })}
              </div>
              <div
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold",
                  isToday && "bg-primary text-primary-foreground",
                )}
              >
                {day.getDate()}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid shrink-0 overflow-y-hidden border-b border-[var(--shell-border-subtle)] [scrollbar-gutter:stable]" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` }}>
        <div className="px-1 py-1 text-[10px] text-muted-foreground">{t("mail.calendar.allDayRow")}</div>
        {days.map((day) => {
          const allDay = layoutDayEvents(
            inView.map((event) => ({
              id: event.id,
              startsAt: event.starts_at,
              endsAt: event.ends_at,
              allDay: event.all_day,
            })),
            day,
          ).allDay;
          return (
            <div
              key={`all-${day.toISOString()}`}
              data-calendar-day={day.toISOString()}
              data-calendar-slot="allday"
              className="relative min-h-8 space-y-0.5 border-l border-[var(--shell-border-subtle)] p-0.5"
            >
              {allDay.map((event) => {
                const source = inView.find((item) => item.id === event.id);
                if (!source) return null;
                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => {
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      onSelect(source);
                    }}
                    onPointerDown={(pointer) => beginDrag(pointer, source)}
                    onPointerMove={(pointer) => moveDrag(pointer, source)}
                    data-calendar-event
                    data-calendar-event-id={event.id}
                    onPointerUp={(pointer) => endDrag(pointer, source)}
                    className={cn(
                      canMoveEvent?.(source) !== false && onMoveEvent && "cursor-grab active:cursor-grabbing",
                      "block w-full truncate rounded px-1 py-0.5 text-left text-[11px] text-white",
                      selectedEventId === event.id && "ring-2 ring-foreground",
                      dragPreview?.id === event.id && "opacity-40",
                    )}
                    style={{ backgroundColor: source.color || "#107C10" }}
                  >
                    {source.subject}
                  </button>
                );
              })}
              {dragPreview?.allDay && dragPreview.dayKey === day.toISOString() ? (
                <div
                  data-calendar-drop-ghost
                  className="pointer-events-none absolute inset-0.5 z-30 rounded border-2 border-dashed border-foreground"
                />
              ) : null}
            </div>
          );
        })}
      </div>

      {/* scrollbar-gutter: Kopf- und Ganztagszeile halten den Platz der Scrollleiste frei, sonst laufen die Spalten auseinander. */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">
        <div className="grid" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))`, height: GRID_DAY_HEIGHT_PX }}>
          <div className="relative">
            {Array.from({ length: GRID_HOURS }, (_, hour) => (
              <div key={hour} className="absolute right-1 text-[10px] text-muted-foreground" style={{ top: hour * HOUR_HEIGHT_PX - 6 }}>
                {hour === 0 ? "" : `${String(hour).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>
          {days.map((day) => {
            const layout = layoutDayEvents(
              inView.map((event) => ({
                id: event.id,
                startsAt: event.starts_at,
                endsAt: event.ends_at,
                allDay: event.all_day,
              })),
              day,
            );
            const isToday = day.toDateString() === todayKey;
            return (
              <div
                key={`col-${day.toISOString()}`}
                data-calendar-day={day.toISOString()}
                data-calendar-slot="timed"
                className="relative border-l border-[var(--shell-border-subtle)]"
                onClick={(event) => {
                  if (!onNewEvent) return;
                  if ((event.target as HTMLElement).closest("[data-calendar-event]")) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  onNewEvent(slotFromOffsetY(event.clientY - rect.top, day));
                }}
              >
                {Array.from({ length: GRID_HOURS }, (_, hour) => (
                  <div
                    key={hour}
                    className="absolute inset-x-0 border-t border-[var(--shell-border-subtle)]"
                    style={{ top: hour * HOUR_HEIGHT_PX }}
                  />
                ))}
                {isToday ? (
                  <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-primary" style={{ top: nowTop }} />
                ) : null}
                {layout.timed.map((block) => {
                  const source = inView.find((item) => item.id === block.id);
                  if (!source) return null;
                  const width = 100 / block.laneCount;
                  return (
                    <button
                      key={block.id}
                      type="button"
                      data-calendar-event
                      data-calendar-event-id={block.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (suppressClickRef.current) {
                          suppressClickRef.current = false;
                          return;
                        }
                        onSelect(source);
                      }}
                      onPointerDown={(pointer) => beginDrag(pointer, source)}
                      onPointerMove={(pointer) => moveDrag(pointer, source)}
                      onPointerUp={(pointer) => endDrag(pointer, source)}
                      className={cn(
                        "absolute z-20 overflow-hidden rounded px-1 py-0.5 text-left text-[11px] leading-tight text-white",
                        canMoveEvent?.(source) !== false && onMoveEvent && "cursor-grab active:cursor-grabbing",
                        selectedEventId === block.id && "ring-2 ring-foreground",
                        dragPreview?.id === block.id && "opacity-40",
                      )}
                      style={{
                        top: block.top,
                        height: Math.max(block.height, 18),
                        left: `calc(${block.lane * width}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                        backgroundColor: source.color || "#107C10",
                      }}
                    >
                      <span className="block truncate font-medium">{source.subject}</span>
                    </button>
                  );
                })}
                {dragPreview && !dragPreview.allDay && dragPreview.dayKey === day.toISOString() ? (
                  <div
                    data-calendar-drop-ghost
                    className="pointer-events-none absolute inset-x-0.5 z-30 rounded border-2 border-dashed border-foreground bg-background/30"
                    style={{ top: dragPreview.top, height: dragPreview.height }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {dragPreview ? (
        <div
          className="pointer-events-none fixed z-50 max-w-40 truncate rounded px-2 py-1 text-[11px] text-white shadow-md"
          style={{
            left: dragPreview.x + 8,
            top: dragPreview.y + 8,
            backgroundColor: dragPreview.color,
          }}
        >
          {dragPreview.subject}
        </div>
      ) : null}
    </div>
  );
}
