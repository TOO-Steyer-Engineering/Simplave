"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GroupedListSkeleton, ListSkeleton } from "@/components/ui/loading-skeletons";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { cn } from "@/lib/utils";
import {
  type CalendarView,
  localDateKeyFromIso,
} from "@/lib/mail/calendar-utils";
import { calendarEntityHref } from "@/lib/mail/calendar-entity-href";
import type { CalendarListParent } from "@/lib/mail/calendar-list-parent";
import {
  useMailCalendarContextActions,
  type MailCalendarInvitationResponse,
} from "@/lib/mail/use-mail-calendar-context-actions";

export type CalendarEventListItem = {
  id: string;
  subject: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  location: string | null;
  status?: string | null;
  my_response?: string | null;
  calendar_id?: string | null;
  color?: string | null;
  listParent?: CalendarListParent | null;
};

function formatListTime(iso: string, allDay: boolean, locale: string): string {
  if (allDay) return locale.startsWith("de") ? "Ganztägig" : "All day";
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatDayHeader(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/**
 * Eine Terminzeile inkl. Rechtsklick-Menü. Eigene Komponente statt Inline-JSX in
 * `.map()` — der Hook darf nicht in einem Map-Callback aufgerufen werden.
 */
function CalendarEventRow({
  event,
  selected,
  onSelect,
  onRespond,
  onDelete,
}: {
  event: CalendarEventListItem;
  selected: boolean;
  onSelect: (event: CalendarEventListItem) => void;
  onRespond: (eventId: string, response: MailCalendarInvitationResponse) => void;
  onDelete: (eventId: string) => void;
}) {
  const { t, locale } = useI18n();

  const contextActions = useMailCalendarContextActions({
    eventId: event.id,
    t,
    onOpen: () => onSelect(event),
    onRespond: (response) => onRespond(event.id, response),
    onDelete: () => onDelete(event.id),
  });

  return (
    <AppContextMenuSurface
      actions={contextActions}
      swipeOpensMenu
      render={
        <div
          role="button"
          tabIndex={0}
          data-calendar-event-id={event.id}
          onClick={() => onSelect(event)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(event);
            }
          }}
          className={cn(
            "block w-full px-3 py-2.5 text-left hover:bg-accent/60",
            selected && "bg-accent"
          )}
        />
      }
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn("truncate text-sm font-medium", event.status === "cancelled" && "line-through text-muted-foreground")}>
          {event.subject}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatListTime(event.starts_at, event.all_day, locale)}
        </span>
      </div>
      {event.listParent ? (
        calendarEntityHref(event.listParent.entity_type, event.listParent.entity_id) ? (
          <Link
            href={calendarEntityHref(event.listParent.entity_type, event.listParent.entity_id)!}
            className="mt-0.5 block truncate text-xs text-muted-foreground ui-link"
            onClick={(e) => e.stopPropagation()}
          >
            {event.listParent.label}
          </Link>
        ) : (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{event.listParent.label}</p>
        )
      ) : null}
      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
        {event.status === "cancelled" ? (
          <span className="text-[10px] font-medium uppercase tracking-wide text-destructive">
            {t("mail.calendar.statusCancelled")}
          </span>
        ) : null}
        {event.my_response && event.my_response !== "none" ? (
          <span className="text-[10px] text-muted-foreground">
            {event.my_response === "accepted"
              ? t("mail.calendar.responseAccepted")
              : event.my_response === "declined"
                ? t("mail.calendar.responseDeclined")
                : event.my_response === "tentative"
                  ? t("mail.calendar.responseTentative")
                  : event.my_response === "organizer"
                    ? t("mail.calendar.responseOrganizer")
                    : null}
          </span>
        ) : null}
      </div>
      {event.location ? (
        <p className="truncate text-xs text-muted-foreground">{event.location}</p>
      ) : null}
    </AppContextMenuSurface>
  );
}

export function CalendarEventList({
  events,
  loading,
  view,
  focusDate,
  selectedEventId,
  onSelect,
  onRespond,
  onDelete,
  onNewEvent,
}: {
  events: CalendarEventListItem[];
  loading: boolean;
  view: CalendarView;
  /** Datum der Tagesansicht — Vorbelegung für „Neuer Termin" bei freier Fläche. */
  focusDate: Date;
  selectedEventId: string | null;
  onSelect: (event: CalendarEventListItem) => void;
  onRespond: (eventId: string, response: MailCalendarInvitationResponse) => void;
  onDelete: (eventId: string) => void;
  onNewEvent?: (date: Date) => void;
}) {
  const { t, locale } = useI18n();

  const grouped = events.reduce<Map<string, CalendarEventListItem[]>>((map, ev) => {
    const key = localDateKeyFromIso(ev.starts_at);
    const list = map.get(key) ?? [];
    list.push(ev);
    map.set(key, list);
    return map;
  }, new Map());

  const sortedDays = [...grouped.keys()].sort();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        {loading ? (
          view === "day" ? <ListSkeleton rows={6} /> : <GroupedListSkeleton groups={2} itemsPerGroup={3} />
        ) : view === "day" ? (
          <AppContextMenuSurface
            actions={
              onNewEvent
                ? [
                    {
                      id: "new-event",
                      label: t("mail.calendar.newEvent"),
                      onSelect: () => onNewEvent(focusDate),
                    },
                  ]
                : []
            }
            render={<div className="flex min-h-full flex-col" />}
          >
            {events.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">{t("mail.calendar.noEvents")}</p>
            ) : (
              <ul className="divide-y">
                {events.map((ev) => (
                  <li key={ev.id}>
                    <CalendarEventRow
                      event={ev}
                      selected={selectedEventId === ev.id}
                      onSelect={onSelect}
                      onRespond={onRespond}
                      onDelete={onDelete}
                    />
                  </li>
                ))}
              </ul>
            )}
          </AppContextMenuSurface>
        ) : events.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("mail.calendar.noEvents")}</p>
        ) : (
          <div className="divide-y">
            {sortedDays.map((dayKey) => {
              const dayEvents = (grouped.get(dayKey) ?? []).sort((a, b) =>
                a.starts_at.localeCompare(b.starts_at)
              );
              const sectionDate = new Date(dayEvents[0]!.starts_at);
              return (
                <AppContextMenuSurface
                  key={dayKey}
                  actions={
                    onNewEvent
                      ? [
                          {
                            id: "new-event",
                            label: t("mail.calendar.newEvent"),
                            onSelect: () => onNewEvent(sectionDate),
                          },
                        ]
                      : []
                  }
                  render={<section />}
                >
                  <div className="sticky top-0 z-10 border-b bg-[var(--shell-card-bg)] px-3 py-1.5 text-xs font-medium text-muted-foreground">
                    {formatDayHeader(dayEvents[0]!.starts_at, locale)}
                  </div>
                  <ul>
                    {dayEvents.map((ev) => (
                      <li key={ev.id}>
                        <CalendarEventRow
                          event={ev}
                          selected={selectedEventId === ev.id}
                          onSelect={onSelect}
                          onRespond={onRespond}
                          onDelete={onDelete}
                        />
                      </li>
                    ))}
                  </ul>
                </AppContextMenuSurface>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
