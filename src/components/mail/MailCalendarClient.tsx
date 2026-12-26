"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { appToast } from "@/lib/ui/app-toast";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import type { MailAccount } from "@/lib/mail/types";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { MOBILE_OVERLAY_CHROME_HEADER_CLASS } from "@/lib/ui/mobile-viewport";
import { useIsMobile, useElementWidthBelow, useMaxWidth } from "@/hooks/use-mobile";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { MOBILE_CHROME_ICON_CLASS, MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { withSearchParam } from "@/lib/url/with-search-param";
import { focusDateFromEventStart } from "@/lib/mail/calendar-event-share";
import {
  type CalendarView,
  eventInRange,
  formatPeriodLabel,
  getCalendarRange,
  localDateKeyFromIso,
  navigateFocusDate,
  toDatetimeLocalValue,
} from "@/lib/mail/calendar-utils";
import { CalendarNav } from "./calendar/CalendarNav";
import { CalendarTimeGrid } from "./calendar/CalendarTimeGrid";
import { isWritableCalendar, type MailCalendarListItem } from "@/lib/mail/calendar-list";
import { CalendarEventList, type CalendarEventListItem } from "./calendar/CalendarEventList";
import { CalendarEventDetail } from "./calendar/CalendarEventDetail";
import { CalendarEventPeek } from "./calendar/CalendarEventPeek";
import { CalendarComposeDialog, type CalendarComposePrefill } from "./calendar/CalendarComposeDialog";
import { mailAccountsForCompose } from "@/lib/mail/account-access";
import { LIVE_NOTIFICATION_SYNC_EVENT } from "@/lib/notifications/live-notification-diff";
import { Menu01 } from "@/components/icons/duotone";

/** Mindestbreiten — nur Pixel, damit Resizable-Panels nicht unter Inhalt ziehbar sind. */
const CALENDAR_NAV_MIN_PX = 280;
const CALENDAR_LIST_MIN_PX = 300;
const CALENDAR_NAV_COLLAPSED_PX = 8;
const CALENDAR_POLL_MS = 30_000;

export function MailCalendarClient({ accounts }: { accounts: MailAccount[] }) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();
  const narrowViewport = useMaxWidth(1440);
  const calendarShellRef = React.useRef<HTMLDivElement>(null);
  /** Drei Spalten brauchen ~1024px Kalenderfläche; sonst Nav ins Sheet. */
  const narrowCalendarArea = useElementWidthBelow(calendarShellRef, 1024);
  const useNavSheet = !isMobile && (narrowViewport || narrowCalendarArea);
  useLockShellScroll(true, calendarShellRef);
  const calendarAccounts = accounts.filter((a) => a.status === "active");
  const canCompose = mailAccountsForCompose(accounts).length > 0;

  const [view, setView] = React.useState<CalendarView>("week");
  const [focusDate, setFocusDate] = React.useState(() => new Date());
  const [events, setEvents] = React.useState<CalendarEventListItem[]>([]);
  const [calendars, setCalendars] = React.useState<MailCalendarListItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedEventId, setSelectedEventId] = React.useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const eventDeepLinkRef = React.useRef<string | null>(null);

  const replaceEventQuery = React.useCallback(
    (eventId: string | null) => {
      router.replace(withSearchParam(pathname, searchParams.toString(), "event", eventId), {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const selectEvent = React.useCallback(
    (eventId: string | null) => {
      eventDeepLinkRef.current = eventId;
      setSelectedEventId(eventId);
      replaceEventQuery(eventId);
    },
    [replaceEventQuery],
  );

  React.useEffect(() => {
    const fromQuery = searchParams.get("event");
    if (!fromQuery) return;
    if (eventDeepLinkRef.current === fromQuery) return;
    eventDeepLinkRef.current = fromQuery;
    void fetch(`/api/calendar/events/${fromQuery}`)
      .then(async (res) => {
        if (!res.ok) {
          appToast.error(t("common.error"));
          eventDeepLinkRef.current = null;
          setSelectedEventId(null);
          replaceEventQuery(null);
          return;
        }
        const data = (await res.json()) as { event?: { starts_at?: string } };
        if (data.event?.starts_at) {
          setFocusDate(focusDateFromEventStart(data.event.starts_at));
        }
        setSelectedEventId(fromQuery);
      })
      .catch(() => {
        appToast.error(t("common.error"));
        eventDeepLinkRef.current = null;
        setSelectedEventId(null);
        replaceEventQuery(null);
      });
  }, [replaceEventQuery, searchParams, t]);
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [addCalendarOpen, setAddCalendarOpen] = React.useState(false);
  const [hideDeclined, setHideDeclined] = React.useState(false);
  const [composeInitialDate, setComposeInitialDate] = React.useState<Date | undefined>(undefined);
  const [composeEventId, setComposeEventId] = React.useState<string | null>(null);
  const [composePrefill, setComposePrefill] = React.useState<CalendarComposePrefill | null>(null);
  const openNewEvent = React.useCallback(() => {
    setNavSheetOpen(false);
    setComposeEventId(null);
    setComposePrefill(null);
    setComposeInitialDate(undefined);
    setComposeOpen(true);
  }, []);
  useAreaCreateActionBridge("kalender.event", openNewEvent);
  const [navSheetOpen, setNavSheetOpen] = React.useState(false);
  const [navPanelCollapsed, setNavPanelCollapsed] = React.useState(false);
  const [detailRefresh, setDetailRefresh] = React.useState(0);
  const mobileViewDefaulted = React.useRef(false);

  React.useEffect(() => {
    if (!isMobile || mobileViewDefaulted.current) return;
    mobileViewDefaulted.current = true;
    setView("day");
  }, [isMobile]);

  const range = React.useMemo(() => getCalendarRange(view, focusDate), [view, focusDate]);

  const fetchRange = React.useMemo(() => {
    const monthRange = getCalendarRange("month", focusDate);
    const from = range.from < monthRange.from ? range.from : monthRange.from;
    const to = range.to > monthRange.to ? range.to : monthRange.to;
    return { from, to };
  }, [range, focusDate]);

  const loadCalendars = React.useCallback(async () => {
    const res = await fetch("/api/calendar/calendars");
    if (!res.ok) return;
    const data = (await res.json()) as { calendars?: MailCalendarListItem[] };
    setCalendars(data.calendars ?? []);
  }, []);

  React.useEffect(() => {
    void loadCalendars();
  }, [loadCalendars]);

  const loadEvents = React.useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const params = new URLSearchParams({
        from: fetchRange.from.toISOString(),
        to: fetchRange.to.toISOString(),
        limit: "500",
      });
      const res = await fetch(`/api/calendar/events?${params}`);
      if (res.ok) {
        const data = (await res.json()) as { events: CalendarEventListItem[] };
        const list = (data.events ?? []).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
        setEvents(list);
      }
    } finally {
      setLoading(false);
    }
  }, [fetchRange.from, fetchRange.to]);

  const removeCalendar = React.useCallback(async (calendarId: string) => {
    if (!window.confirm(t("mail.calendar.removeCalendar"))) return;
    await fetch(`/api/calendar/calendars/${calendarId}`, { method: "DELETE" });
    await loadCalendars();
    await loadEvents();
  }, [loadCalendars, loadEvents, t]);

  const patchCalendar = React.useCallback(async (calendarId: string, patch: { name?: string; color?: string }) => {
    setCalendars((current) =>
      current.map((calendar) => (calendar.id === calendarId ? { ...calendar, ...patch } : calendar)),
    );
    const res = await fetch(`/api/calendar/calendars/${calendarId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) appToast.error(t("saveState.feedback.saveFailed"));
    await loadCalendars();
    await loadEvents();
  }, [loadCalendars, loadEvents, t]);

  const showOnlyCalendar = React.useCallback(async (calendarId: string) => {
    setCalendars((current) =>
      current.map((calendar) => ({ ...calendar, visible: calendar.id === calendarId })),
    );
    await Promise.all(
      calendars.map((calendar) =>
        fetch(`/api/calendar/calendars/${calendar.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visible: calendar.id === calendarId }),
        }),
      ),
    );
    await loadEvents();
  }, [calendars, loadEvents]);

  const moveEvent = React.useCallback(async (event: CalendarEventListItem, startsAt: string, endsAt: string) => {
    setEvents((current) =>
      current.map((item) => (item.id === event.id ? { ...item, starts_at: startsAt, ends_at: endsAt } : item)),
    );
    const res = await fetch(`/api/calendar/events/${event.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startsAt, endsAt }),
    });
    if (!res.ok) {
      appToast.error(t("saveState.feedback.saveFailed"));
      await loadEvents();
    }
  }, [loadEvents, t]);

  const toggleCalendar = React.useCallback(async (calendarId: string, visible: boolean) => {
    setCalendars((current) =>
      current.map((calendar) => (calendar.id === calendarId ? { ...calendar, visible } : calendar)),
    );
    await fetch(`/api/calendar/calendars/${calendarId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible }),
    });
    await loadEvents();
  }, [loadEvents]);

  React.useEffect(() => {
    void loadEvents();
    const interval = window.setInterval(() => void loadEvents({ silent: true }), CALENDAR_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadEvents({ silent: true });
    };
    const onNotify = () => void loadEvents({ silent: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onNotify);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onNotify);
    };
  }, [loadEvents]);

  const visibleEvents = React.useMemo(
    () =>
      events.filter((ev) => {
        if (!eventInRange(ev.starts_at, range.from, range.to)) return false;
        if (hideDeclined && (ev.my_response === "declined" || ev.status === "cancelled")) return false;
        return true;
      }),
    [events, hideDeclined, range.from, range.to]
  );

  const eventCountByDay = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of events) {
      if (hideDeclined && (ev.my_response === "declined" || ev.status === "cancelled")) continue;
      const key = localDateKeyFromIso(ev.starts_at);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [events, hideDeclined]);

  const periodLabel = formatPeriodLabel(view, focusDate, locale);

  async function handleInvitation(
    eventId: string,
    response: "accepted" | "declined" | "tentative"
  ) {
    const res = await fetch("/api/calendar/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, response }),
    });
    if (!res.ok) {
      appToast.error(t("saveState.feedback.saveFailed"));
      return;
    }
    setDetailRefresh((n) => n + 1);
    await loadEvents();
  }

  async function handleDeleteEvent(eventId: string) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/calendar/events/${eventId}`, { method: "DELETE" });
    if (!res.ok) {
      appToast.error(t("saveState.feedback.saveFailed"));
      return;
    }
    if (selectedEventId === eventId) selectEvent(null);
    await loadEvents();
  }

  if (calendarAccounts.length === 0) {
    return (
      <ListBrowsePageFrame className="gap-0">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-none border-0 bg-transparent p-12 text-center">
          <p className="max-w-md text-sm text-muted-foreground">{t("mail.calendar.noSyncAccounts")}</p>
          <Button variant="default" size="sm" nativeButton={false} render={<Link href={Routes.mail.settings} />}>
            {t("mail.goToSettings")}
          </Button>
        </div>
      </ListBrowsePageFrame>
    );
  }

  const calendarNav = (
    <CalendarNav
      view={view}
      focusDate={focusDate}
      onViewChange={setView}
      onFocusDateChange={(date) => {
        setFocusDate(date);
        selectEvent(null);
      }}
      eventCountByDay={eventCountByDay}
      accounts={calendarAccounts}
      calendars={calendars}
      onToggleCalendar={(calendarId, visible) => void toggleCalendar(calendarId, visible)}
      onRemoveCalendar={(calendarId) => void removeCalendar(calendarId)}
      onPatchCalendar={(calendarId, patch) => void patchCalendar(calendarId, patch)}
      onShowOnlyCalendar={(calendarId) => void showOnlyCalendar(calendarId)}
      onCalendarsChanged={() => void loadCalendars()}
      addOpen={addCalendarOpen}
      onAddOpenChange={setAddCalendarOpen}
      hideDeclined={hideDeclined}
      onHideDeclinedChange={setHideDeclined}
    />
  );

  const showNavMenu = isMobile || useNavSheet || navPanelCollapsed;

  const listHeader = (
    <div data-mail-calendar-header className="flex shrink-0 flex-col gap-1.5 border-b border-[var(--shell-border-subtle)] px-3 pb-1.5 touch-none">
      <div className="flex min-h-[32px] items-center justify-start gap-2">
        {showNavMenu ? (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={isMobile ? MOBILE_CHROME_ICON_CLASS : undefined}
            aria-label={t("mail.calendar.title")}
            onClick={() => setNavSheetOpen(true)}
          >
            <Menu01 className="size-4" />
          </Button>
        ) : null}
        <div className="flex min-w-0 flex-1 items-center justify-start gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={isMobile ? MOBILE_CHROME_ICON_CLASS : undefined}
            onClick={() => setFocusDate(navigateFocusDate(view, focusDate, -1))}
            aria-label={t("mail.calendar.previous")}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-0 truncate text-left text-sm font-medium capitalize">
            {periodLabel}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={isMobile ? MOBILE_CHROME_ICON_CLASS : undefined}
            onClick={() => setFocusDate(navigateFocusDate(view, focusDate, 1))}
            aria-label={t("mail.calendar.next")}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      {isMobile ? (
        <div className="grid grid-cols-3 gap-2">
          {(["day", "week", "month"] as CalendarView[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setView(item)}
              className={cn(
                `${MOBILE_TAP_SECONDARY_ROW_CLASS} rounded-[5px] border px-2 text-sm font-medium transition-colors`,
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
    </div>
  );

  const eventList = (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {view === "month" ? listHeader : null}
      {view === "month" ? (
      <CalendarEventList
        events={visibleEvents}
        loading={loading}
        view={view}
        focusDate={focusDate}
        selectedEventId={selectedEventId}
        onSelect={(ev) => selectEvent(ev.id)}
        onRespond={(eventId, response) => void handleInvitation(eventId, response)}
        onDelete={(eventId) => void handleDeleteEvent(eventId)}
        onNewEvent={
          canCompose
            ? (date) => {
                setComposeEventId(null);
                setComposePrefill(null);
                setComposeInitialDate(date);
                setComposeOpen(true);
              }
            : undefined
        }
      />
      ) : (
        <CalendarTimeGrid
          view={view}
          focusDate={focusDate}
          events={visibleEvents}
          selectedEventId={selectedEventId}
          showViewSwitch={isMobile}
          onViewChange={setView}
          onFocusDateChange={(date) => {
            setFocusDate(date);
            selectEvent(null);
          }}
          onSelect={(ev) => selectEvent(ev.id)}
          onNewEvent={
            canCompose
              ? (date) => {
                  setComposeEventId(null);
                  setComposePrefill(null);
                  setComposeInitialDate(date);
                  setComposeOpen(true);
                }
              : undefined
          }
          canMoveEvent={(event) => {
            if (!event.calendar_id) return true;
            const calendar = calendars.find((item) => item.id === event.calendar_id);
            return calendar ? isWritableCalendar(calendar.kind) : false;
          }}
          onMoveEvent={(event, startsAt, endsAt) => void moveEvent(event, startsAt, endsAt)}
        />
      )}
    </div>
  );

  const eventDetail = (onClose?: () => void) => (
    <CalendarEventDetail
      key={`${selectedEventId ?? "none"}-${detailRefresh}`}
      eventId={selectedEventId}
      onInvitation={handleInvitation}
      onBack={isMobile ? () => selectEvent(null) : undefined}
      onClose={onClose}
      onEdit={(event) => {
        setComposeEventId(event.id);
        setComposePrefill({
          subject: event.subject,
          location: event.location ?? undefined,
          startsAt: toDatetimeLocalValue(new Date(event.starts_at)),
          endsAt: toDatetimeLocalValue(new Date(event.ends_at)),
        });
        setComposeOpen(true);
      }}
      onDelete={(eventId) => void handleDeleteEvent(eventId)}
    />
  );

  const eventPeek =
    !isMobile && selectedEventId ? (
      <CalendarEventPeek eventId={selectedEventId} onClose={() => selectEvent(null)}>
        {eventDetail(() => selectEvent(null))}
      </CalendarEventPeek>
    ) : null;

  const navSheet = (
    <Dialog open={navSheetOpen} onOpenChange={setNavSheetOpen}>
      <DialogContent
        mobileLayout="centered"
        showFullscreenButton={false}
        className="gap-0 overflow-hidden p-0 sm:max-w-[min(92vw,24rem)]"
      >
        <DialogHeader className={MOBILE_OVERLAY_CHROME_HEADER_CLASS}>
          <DialogTitle className="text-sm font-semibold">{t("mail.calendar.title")}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 max-h-[min(85dvh,34rem)] overflow-hidden">{calendarNav}</div>
      </DialogContent>
    </Dialog>
  );

  const shellClassName = isMobile
    ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-[var(--shell-card-bg)] shadow-none"
    : "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

  const calendarShellActions: AppContextMenuAction[] = [
    ...(canCompose
      ? [
          {
            id: "new-event",
            label: t("mail.calendar.newEvent"),
            onSelect: () => {
              setComposeEventId(null);
              setComposePrefill(null);
              setComposeInitialDate(focusDate);
              setComposeOpen(true);
            },
          },
        ]
      : []),
    {
      id: "add-calendar",
      label: t("mail.calendar.addCalendar"),
      separatorBefore: canCompose,
      onSelect: () => setAddCalendarOpen(true),
    },
  ];

  return (
    <ListBrowsePageFrame className="gap-0">
      {isMobile ? (
        <AppContextMenuSurface
          actions={calendarShellActions}
          render={<div ref={calendarShellRef} className={shellClassName} />}
        >
          {selectedEventId ? eventDetail() : eventList}
          {navSheet}
        </AppContextMenuSurface>
      ) : useNavSheet ? (
        <AppContextMenuSurface
          actions={calendarShellActions}
          render={<div ref={calendarShellRef} className={shellClassName} />}
        >
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{eventList}</div>
          {eventPeek}
          {navSheet}
        </AppContextMenuSurface>
      ) : (
        <AppContextMenuSurface
          actions={calendarShellActions}
          render={<div ref={calendarShellRef} className={shellClassName} />}
        >
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 min-w-0 flex-1 overflow-hidden">
            <ResizablePanel
              id="calendar-nav"
              defaultSize={`${CALENDAR_NAV_MIN_PX}px`}
              minSize={`${CALENDAR_NAV_MIN_PX}px`}
              maxSize="360px"
              collapsible
              collapsedSize="0%"
              groupResizeBehavior="preserve-pixel-size"
              className="overflow-hidden"
              onResize={(size) => {
                setNavPanelCollapsed(size.inPixels <= CALENDAR_NAV_COLLAPSED_PX);
              }}
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{calendarNav}</div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel
              id="calendar-list"
              defaultSize="70%"
              minSize={`${CALENDAR_LIST_MIN_PX}px`}
              className="min-w-0 overflow-hidden"
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{eventList}</div>
            </ResizablePanel>
          </ResizablePanelGroup>
          {eventPeek}
          {navSheet}
        </AppContextMenuSurface>
      )}

      <CalendarComposeDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        accounts={calendarAccounts}
        calendars={calendars}
        prefill={composePrefill}
        eventId={composeEventId}
        focusDate={focusDate}
        initialDate={composeInitialDate}
        onCreated={(createdId) => {
          if (createdId) selectEvent(createdId);
          setDetailRefresh((n) => n + 1);
          void loadEvents();
        }}
      />
    </ListBrowsePageFrame>
  );
}
