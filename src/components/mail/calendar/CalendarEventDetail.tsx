"use client";

import * as React from "react";
import DOMPurify from "dompurify";
import { Clock, Copy, MapPin, SquareArrowOutUpRight, Users, Video, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { DetailPaneSkeleton } from "@/components/ui/loading-skeletons";
import { appToast } from "@/lib/ui/app-toast";
import {
  extractOnlineMeetingUrl,
  isUsableOnlineMeetingUrl,
  onlineMeetingCopy,
} from "@/lib/mail/online-meeting-url";
import { calendarEventShareHref } from "@/lib/mail/calendar-event-share";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { useMailCalendarContextActions } from "@/lib/mail/use-mail-calendar-context-actions";
import {
  CalendarEntityLinkPanel,
  type CalendarEntityLink,
} from "@/components/mail/calendar/CalendarEntityLinkPanel";

type CalendarEvent = {
  id: string;
  subject: string;
  location: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  organizer_address: string | null;
  body_html?: string | null;
  status?: "confirmed" | "tentative" | "cancelled" | string | null;
  my_response?: "accepted" | "declined" | "tentative" | "organizer" | "none" | string | null;
  online_meeting_url?: string | null;
};

type Attendee = {
  address: string;
  name: string | null;
  role: string;
  response: string;
};

type LinkedSiteLogEntry = {
  id: string;
  occurred_at: string;
  events: string | null;
  category: string;
};

function formatEventDate(starts: string, locale: string): string {
  return new Date(starts).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatClock(value: string, locale: string): string {
  return new Date(value).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function personLabel(address: string | null, attendees: Attendee[]): string {
  if (!address) return "";
  const match = attendees.find((a) => a.address.toLowerCase() === address.toLowerCase());
  return match?.name?.trim() || address;
}

function initials(label: string): string {
  const parts = label.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  return label.slice(0, 2).toUpperCase();
}

function sanitizeEventHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel"],
  });
}

function responseLabel(
  response: string | null | undefined,
  t: (key: string) => string,
): string {
  switch (response) {
    case "accepted":
      return t("mail.calendar.responseAccepted");
    case "declined":
      return t("mail.calendar.responseDeclined");
    case "tentative":
      return t("mail.calendar.responseTentative");
    case "organizer":
      return t("mail.calendar.responseOrganizer");
    default:
      return t("mail.calendar.responseNone");
  }
}

function statusLabel(status: string | null | undefined, t: (key: string) => string): string {
  switch (status) {
    case "cancelled":
      return t("mail.calendar.statusCancelled");
    case "tentative":
      return t("mail.calendar.statusTentative");
    default:
      return t("mail.calendar.statusConfirmed");
  }
}

export function CalendarEventDetail({
  eventId,
  onInvitation,
  onBack,
  onEdit,
  onDelete,
  onClose,
  inSheet = false,
}: {
  eventId: string | null;
  onInvitation: (eventId: string, response: "accepted" | "declined" | "tentative") => Promise<void>;
  onBack?: () => void;
  onEdit?: (event: CalendarEvent) => void;
  onDelete?: (eventId: string) => void;
  onClose?: () => void;
  /** Overlay (Modal/Sheet): rechts Platz für den Schließen-Button, kein Seiten-Chrome. */
  inSheet?: boolean;
}) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();
  const [loading, setLoading] = React.useState(false);
  const [attendeesOpen, setAttendeesOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<{
    event: CalendarEvent;
    attendees: Attendee[];
    links: CalendarEntityLink[];
    linkedSiteLogEntries: LinkedSiteLogEntry[];
  } | null>(null);

  React.useEffect(() => {
    if (!eventId) {
      setDetail(null);
      return;
    }
    setAttendeesOpen(false);
    setLoading(true);
    void fetch(`/api/calendar/events/${eventId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.event) {
          setDetail({
            event: data.event,
            attendees: data.attendees ?? [],
            links: data.links ?? [],
            linkedSiteLogEntries: data.linkedSiteLogEntries ?? [],
          });
        } else setDetail(null);
      })
      .finally(() => setLoading(false));
  }, [eventId]);

  const loadedEvent = detail?.event ?? null;
  const contextActions = useMailCalendarContextActions({
    eventId: eventId ?? "",
    t,
    openLabel: t("common.edit"),
    onOpen: () => {
      if (loadedEvent) onEdit?.(loadedEvent);
    },
    onRespond: (response) => {
      if (eventId) void onInvitation(eventId, response);
    },
    onDelete: () => {
      if (eventId) onDelete?.(eventId);
    },
  });

  if (!eventId) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center p-8 text-center text-sm text-muted-foreground">
        {t("mail.calendar.selectEvent")}
      </div>
    );
  }

  if (loading || !detail) {
    return <DetailPaneSkeleton className="h-full" />;
  }

  const { event, attendees, links, linkedSiteLogEntries } = detail;
  const storedMeetingUrl = event.online_meeting_url?.trim() ?? "";
  const teamsUrl = isUsableOnlineMeetingUrl(storedMeetingUrl)
    ? storedMeetingUrl
    : extractOnlineMeetingUrl(event.body_html, event.location);
  const meetingCopy = onlineMeetingCopy(teamsUrl);
  const safeBody = event.body_html ? sanitizeEventHtml(event.body_html) : null;
  const organizer = personLabel(event.organizer_address, attendees);
  const isOrganizer = event.my_response === "organizer";
  const responseText = isOrganizer
    ? statusLabel(event.status, t)
    : event.my_response === "none" || !event.my_response
      ? t("mail.calendar.notResponded")
      : responseLabel(event.my_response, t);
  const place =
    event.location?.trim() ||
    (teamsUrl
      ? meetingCopy.providerKey
        ? t(meetingCopy.providerKey)
        : t("mail.calendar.onlineMeeting")
      : "");

  return (
    <AppContextMenuSurface
      actions={contextActions}
      render={<div className="flex h-full min-h-0 flex-col" />}
    >
      {onBack ? (
        <div className="px-3 pt-3">
          <BackButton aria-label={t("common.back")} onClick={onBack} />
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 px-4 py-4 text-sm">
          <div
            {...(isMobile && !inSheet ? { "data-mobile-first-chrome": "" } : {})}
            className={cn("flex items-start gap-3", inSheet && "pr-14")}
          >
            <span
              className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#5b5fc7] text-white"
              aria-hidden
            >
              <Video className="size-3.5" />
            </span>
            <h2
              className={cn(
                "min-w-0 flex-1 text-lg font-semibold leading-snug",
                isMobile ? "whitespace-normal break-words" : "break-words",
              )}
            >
              {event.subject}
            </h2>
            <div className="flex shrink-0 items-center">
              {onEdit ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("common.edit")}
                  onClick={() => onEdit(event)}
                >
                  <SquareArrowOutUpRight className="size-4" aria-hidden />
                </Button>
              ) : null}
              {onClose ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("common.close")}
                  onClick={onClose}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label={t("mail.calendar.copyLink")}
                title={t("mail.calendar.copyLink")}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(calendarEventShareHref(window.location.origin, event.id))
                    .then(() => appToast.success(t("mail.calendar.linkCopied")))
                    .catch(() => {
                      /* clipboard blocked */
                    });
                }}
              >
                <Copy className="size-4" aria-hidden />
              </Button>
            </div>
          </div>

          {event.status === "cancelled" || event.status === "tentative" ? (
            <p className="text-sm text-muted-foreground">{statusLabel(event.status, t)}</p>
          ) : null}

          <div className="flex gap-3">
            <Clock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0">
              <p>{formatEventDate(event.starts_at, locale)}</p>
              <p className="text-muted-foreground">
                {event.all_day
                  ? t("mail.calendar.allDayRow")
                  : t("mail.calendar.timeRange", {
                      start: formatClock(event.starts_at, locale),
                      end: formatClock(event.ends_at, locale),
                    })}
              </p>
            </div>
          </div>

          {place ? (
            <div className="flex gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
              <p className="min-w-0 break-words">{place}</p>
            </div>
          ) : null}

          {teamsUrl ? (
            <div className="pl-8">
              <a
                href={teamsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(meetingCopy.joinKey)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-[5px] bg-[#0e7a86] px-3 text-sm font-medium text-white hover:bg-[#0c6872]",
                  isMobile ? "h-[32px] min-h-[32px]" : "h-8",
                )}
              >
                <Video className="size-4" aria-hidden />
                {meetingCopy.providerKey ? t(meetingCopy.providerKey) : t("mail.calendar.join")}
              </a>
            </div>
          ) : null}

          {organizer ? (
            <div className="flex items-center gap-3">
              <span
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#8a6a2f] text-xs font-semibold text-white"
                aria-hidden
              >
                {initials(organizer)}
              </span>
              <p className="min-w-0 break-words">
                {isOrganizer
                  ? t("mail.calendar.youAreOrganizer")
                  : t("mail.calendar.invitedYou", { name: organizer })}
              </p>
            </div>
          ) : null}

          <div className="flex items-center gap-3">
            <Users className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <p className="min-w-0 flex-1">{responseText}</p>
            {isOrganizer ? null : (
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" />}>
                  {t("mail.calendar.rsvp")}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => void onInvitation(event.id, "accepted")}>
                    {t("mail.calendar.accept")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void onInvitation(event.id, "tentative")}>
                    {t("mail.calendar.tentative")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void onInvitation(event.id, "declined")}>
                    {t("mail.calendar.decline")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {organizer ? (
            <>
              <Separator />
              <div className="space-y-0.5">
                <p className="text-muted-foreground">{t("mail.calendar.fromLabel")}</p>
                {organizer !== event.organizer_address ? (
                  <p className="break-words">{organizer}</p>
                ) : null}
                {event.organizer_address ? (
                  <a
                    href={`mailto:${event.organizer_address}`}
                    className="break-all text-[#0e7a86] underline-offset-2 hover:underline"
                  >
                    {event.organizer_address}
                  </a>
                ) : null}
              </div>
            </>
          ) : null}

          {attendees.length > 0 ? (
            <div>
              <button
                type="button"
                className="text-[#0e7a86] hover:underline"
                onClick={() => setAttendeesOpen((open) => !open)}
              >
                {attendeesOpen
                  ? t("mail.calendar.hideAttendees")
                  : t("mail.calendar.showAttendees", { count: attendees.length })}
              </button>
              {attendeesOpen ? (
                <ul className="mt-2 space-y-1.5">
                  {attendees.map((a) => (
                    <li key={a.address} className="flex items-center justify-between gap-2">
                      <span className="truncate">{a.name || a.address}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {responseLabel(a.response, t)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <Separator />

          <CalendarEntityLinkPanel
            eventId={event.id}
            links={links}
            onChanged={(next) => setDetail((prev) => (prev ? { ...prev, links: next } : prev))}
          />

          {safeBody ? (
            <div>
              <div className="mb-2 text-sm font-medium">{t("mail.calendar.notes")}</div>
              <div
                className="prose prose-sm dark:prose-invert max-w-none break-words rounded-[5px] border bg-muted/30 p-3"
                // eslint-disable-next-line react/no-danger -- sanitisiert via DOMPurify
                dangerouslySetInnerHTML={{ __html: safeBody }}
              />
            </div>
          ) : null}

          {linkedSiteLogEntries.length > 0 ? (
            <div>
              <div className="mb-2 text-sm font-medium">{t("mail.calendar.linkedSiteLogs")}</div>
              <ul className="space-y-1">
                {linkedSiteLogEntries.map((entry) => (
                  <li key={entry.id} className="rounded-[5px] border px-2 py-1.5 text-xs">
                    {new Date(entry.occurred_at).toLocaleString(locale)} — {entry.events ?? entry.category}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </ScrollArea>
    </AppContextMenuSurface>
  );
}
