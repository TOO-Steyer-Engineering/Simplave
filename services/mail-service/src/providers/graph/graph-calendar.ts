import type {
  CalendarSyncChange,
  OutgoingCalendarEvent,
  RemoteAttendee,
  RemoteCalendarEvent,
} from "../provider.js";

/** Graph calendarView/delta → EasyERP CalendarSyncChange. */

export type GraphDateTime = {
  dateTime?: string | null;
  timeZone?: string | null;
};

export type GraphEmailAddress = {
  address?: string | null;
  name?: string | null;
};

export type GraphAttendee = {
  type?: string | null;
  status?: { response?: string | null } | null;
  emailAddress?: GraphEmailAddress | null;
};

export type GraphCalendarEvent = {
  id?: string;
  iCalUId?: string | null;
  subject?: string | null;
  body?: { contentType?: string | null; content?: string | null } | null;
  location?: { displayName?: string | null } | null;
  start?: GraphDateTime | null;
  end?: GraphDateTime | null;
  isAllDay?: boolean | null;
  isCancelled?: boolean | null;
  showAs?: string | null;
  organizer?: { emailAddress?: GraphEmailAddress | null } | null;
  responseStatus?: { response?: string | null } | null;
  reminderMinutesBeforeStart?: number | null;
  attendees?: GraphAttendee[] | null;
  onlineMeetingUrl?: string | null;
  onlineMeeting?: { joinUrl?: string | null } | null;
  "@removed"?: { reason?: string };
};

function extractTeamsJoinUrl(event: GraphCalendarEvent, bodyHtml: string | null): string | null {
  const direct = event.onlineMeeting?.joinUrl?.trim() || event.onlineMeetingUrl?.trim();
  if (direct) return direct;
  if (!bodyHtml) return null;
  const match = bodyHtml.match(/https:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^\s"'<>\\]+/i);
  return match?.[0]?.replace(/&amp;/g, "&") ?? null;
}

/** Erst-Sync: 6 Monate zurueck, 18 Monate voraus (calendarView verlangt Fenster). */
export function defaultCalendarViewWindow(now: Date = new Date()): {
  startDateTime: string;
  endDateTime: string;
} {
  const start = new Date(now);
  start.setUTCMonth(start.getUTCMonth() - 6);
  const end = new Date(now);
  end.setUTCMonth(end.getUTCMonth() + 18);
  return {
    startDateTime: start.toISOString().replace(/\.\d{3}Z$/, "Z"),
    endDateTime: end.toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
}

const GRAPH_PRESET_COLORS: Record<string, string> = {
  lightblue: "#0078D4",
  lightgreen: "#107C10",
  lightorange: "#CA5010",
  lightgray: "#69797E",
  lightyellow: "#C19C00",
  lightteal: "#038387",
  lightpink: "#E3008C",
  lightbrown: "#8E562E",
  lightred: "#D13438",
};

export function graphCalendarColor(color: string | null | undefined, hexColor: string | null | undefined): string {
  const hex = hexColor?.trim();
  if (hex && /^#?[0-9a-f]{6}$/i.test(hex)) return hex.startsWith("#") ? hex : `#${hex}`;
  const preset = GRAPH_PRESET_COLORS[(color ?? "").replace(/\s+/g, "").toLowerCase()];
  return preset ?? "#0078D4";
}

export function buildCalendarDeltaUrl(
  root: string,
  syncToken: string | null,
  now: Date = new Date(),
  resource = "calendarView",
): string {
  if (syncToken?.startsWith("http")) return syncToken;
  const { startDateTime, endDateTime } = defaultCalendarViewWindow(now);
  // Kein $select: calendarView/delta akzeptiert das nicht zuverlaessig.
  const params = new URLSearchParams({ startDateTime, endDateTime });
  const base = resource.startsWith("/") || resource.startsWith("http") ? resource : `${root}/${resource}`;
  return `${base}/delta?${params.toString()}`;
}

export function parseGraphDateTime(dt: GraphDateTime | null | undefined): Date | null {
  if (!dt?.dateTime) return null;
  const raw = dt.dateTime.trim();
  if (!raw) return null;
  if (/Z$/i.test(raw) || /[+-]\d{2}:\d{2}$/.test(raw)) {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const tz = (dt.timeZone ?? "UTC").trim().toUpperCase();
  if (tz === "UTC" || tz === "UTC STANDARD TIME") {
    const parsed = new Date(`${raw.replace(/\.\d+$/, "")}Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  // Ohne TZ-DB: als UTC interpretieren (Anzeige bleibt konsistent im ERP).
  const parsed = new Date(`${raw.replace(/\.\d+$/, "")}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function mapResponse(response: string | null | undefined): RemoteAttendee["response"] {
  switch ((response ?? "").toLowerCase()) {
    case "accepted":
      return "accepted";
    case "declined":
      return "declined";
    case "tentativelyaccepted":
    case "tentative":
      return "tentative";
    default:
      return "none";
  }
}

function mapMyResponse(
  response: string | null | undefined,
): RemoteCalendarEvent["myResponse"] {
  switch ((response ?? "").toLowerCase()) {
    case "accepted":
      return "accepted";
    case "declined":
      return "declined";
    case "tentativelyaccepted":
    case "tentative":
      return "tentative";
    case "organizer":
      return "organizer";
    case "notresponded":
    case "none":
      return "none";
    default:
      return "none";
  }
}

function mapAttendeeRole(type: string | null | undefined): RemoteAttendee["role"] {
  switch ((type ?? "").toLowerCase()) {
    case "optional":
      return "optional";
    case "resource":
      return "resource";
    default:
      return "required";
  }
}

export function mapGraphEventToRemote(event: GraphCalendarEvent): RemoteCalendarEvent | null {
  if (!event.id) return null;
  const status: RemoteCalendarEvent["status"] = event.isCancelled
    ? "cancelled"
    : (event.showAs ?? "").toLowerCase() === "tentative"
      ? "tentative"
      : "confirmed";

  const attendees: RemoteAttendee[] = [];
  for (const attendee of event.attendees ?? []) {
    const address = attendee.emailAddress?.address?.trim().toLowerCase();
    if (!address) continue;
    attendees.push({
      address,
      name: attendee.emailAddress?.name?.trim() || null,
      role: mapAttendeeRole(attendee.type),
      response: mapResponse(attendee.status?.response),
    });
  }

  const bodyHtml =
    (event.body?.contentType ?? "").toLowerCase() === "html"
      ? (event.body?.content ?? null)
      : event.body?.content
        ? `<pre>${event.body.content}</pre>`
        : null;

  return {
    providerEventId: event.id,
    icalUid: event.iCalUId ?? null,
    subject: event.subject ?? "",
    bodyHtml,
    location: event.location?.displayName ?? null,
    onlineMeetingUrl: extractTeamsJoinUrl(event, bodyHtml),
    startsAt: parseGraphDateTime(event.start),
    endsAt: parseGraphDateTime(event.end),
    allDay: event.isAllDay ?? false,
    organizerAddress: event.organizer?.emailAddress?.address?.trim().toLowerCase() ?? null,
    status,
    myResponse: mapMyResponse(event.responseStatus?.response),
    reminderMinutes: event.reminderMinutesBeforeStart ?? null,
    attendees,
  };
}

/**
 * calendarView/delta liefert haeufig Stub-Objekte (id + start/end, ohne subject).
 * Die muessen per GET /events/{id} nachgeladen werden — sonst entstehen leere UI-Eintraege.
 */
export function isIncompleteGraphEvent(event: GraphCalendarEvent): boolean {
  if (!event.id || event["@removed"]) return false;
  const subject = typeof event.subject === "string" ? event.subject.trim() : "";
  return subject.length === 0;
}

export function isIncompleteRemoteEvent(event: RemoteCalendarEvent): boolean {
  return event.subject.trim().length === 0;
}

export function mapGraphCalendarDeltaItems(items: GraphCalendarEvent[]): CalendarSyncChange[] {
  const changes: CalendarSyncChange[] = [];
  for (const item of items) {
    if (!item.id) continue;
    if (item["@removed"]) {
      changes.push({ kind: "deleted", providerEventId: item.id });
      continue;
    }
    const event = mapGraphEventToRemote(item);
    if (!event) continue;
    changes.push({ kind: "updated", event });
  }
  return changes;
}

function toGraphDateTime(date: Date, allDay: boolean): GraphDateTime {
  if (allDay) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return { dateTime: `${y}-${m}-${d}T00:00:00.0000000`, timeZone: "UTC" };
  }
  return {
    dateTime: date.toISOString().replace(/\.\d{3}Z$/, ".0000000"),
    timeZone: "UTC",
  };
}

/** Payload fuer POST/PATCH /events */
export function toGraphEventPayload(event: OutgoingCalendarEvent): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    subject: event.subject,
    start: toGraphDateTime(event.startsAt, event.allDay ?? false),
    end: toGraphDateTime(event.endsAt, event.allDay ?? false),
    isAllDay: event.allDay ?? false,
  };
  if (event.bodyHtml != null) {
    payload.body = { contentType: "HTML", content: event.bodyHtml };
  }
  if (event.location != null) {
    payload.location = { displayName: event.location };
  }
  if (event.reminderMinutes != null) {
    payload.reminderMinutesBeforeStart = event.reminderMinutes;
  }
  if (event.sendInvitations && (event.attendees?.length ?? 0) > 0) {
    payload.attendees = event.attendees!.map((a) => ({
      emailAddress: { address: a.address, name: a.name ?? undefined },
      type: a.optional ? "optional" : "required",
    }));
  }
  if (event.isOnlineMeeting) {
    payload.isOnlineMeeting = true;
    payload.onlineMeetingProvider = "teamsForBusiness";
  }
  return payload;
}
