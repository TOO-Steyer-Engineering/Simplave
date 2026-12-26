function extractTeamsJoinUrl(event, bodyHtml) {
    const direct = event.onlineMeeting?.joinUrl?.trim() || event.onlineMeetingUrl?.trim();
    if (direct)
        return direct;
    if (!bodyHtml)
        return null;
    const match = bodyHtml.match(/https:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^\s"'<>\\]+/i);
    return match?.[0]?.replace(/&amp;/g, "&") ?? null;
}
/** Erst-Sync: 6 Monate zurueck, 18 Monate voraus (calendarView verlangt Fenster). */
export function defaultCalendarViewWindow(now = new Date()) {
    const start = new Date(now);
    start.setUTCMonth(start.getUTCMonth() - 6);
    const end = new Date(now);
    end.setUTCMonth(end.getUTCMonth() + 18);
    return {
        startDateTime: start.toISOString().replace(/\.\d{3}Z$/, "Z"),
        endDateTime: end.toISOString().replace(/\.\d{3}Z$/, "Z"),
    };
}
export function buildCalendarDeltaUrl(root, syncToken, now = new Date()) {
    if (syncToken?.startsWith("http"))
        return syncToken;
    const { startDateTime, endDateTime } = defaultCalendarViewWindow(now);
    // Kein $select: calendarView/delta akzeptiert das nicht zuverlaessig.
    const params = new URLSearchParams({ startDateTime, endDateTime });
    return `${root}/calendarView/delta?${params.toString()}`;
}
export function parseGraphDateTime(dt) {
    if (!dt?.dateTime)
        return null;
    const raw = dt.dateTime.trim();
    if (!raw)
        return null;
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
function mapResponse(response) {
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
function mapMyResponse(response) {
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
function mapAttendeeRole(type) {
    switch ((type ?? "").toLowerCase()) {
        case "optional":
            return "optional";
        case "resource":
            return "resource";
        default:
            return "required";
    }
}
export function mapGraphEventToRemote(event) {
    if (!event.id)
        return null;
    const status = event.isCancelled
        ? "cancelled"
        : (event.showAs ?? "").toLowerCase() === "tentative"
            ? "tentative"
            : "confirmed";
    const attendees = [];
    for (const attendee of event.attendees ?? []) {
        const address = attendee.emailAddress?.address?.trim().toLowerCase();
        if (!address)
            continue;
        attendees.push({
            address,
            name: attendee.emailAddress?.name?.trim() || null,
            role: mapAttendeeRole(attendee.type),
            response: mapResponse(attendee.status?.response),
        });
    }
    const bodyHtml = (event.body?.contentType ?? "").toLowerCase() === "html"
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
export function isIncompleteGraphEvent(event) {
    if (!event.id || event["@removed"])
        return false;
    const subject = typeof event.subject === "string" ? event.subject.trim() : "";
    return subject.length === 0;
}
export function isIncompleteRemoteEvent(event) {
    return event.subject.trim().length === 0;
}
export function mapGraphCalendarDeltaItems(items) {
    const changes = [];
    for (const item of items) {
        if (!item.id)
            continue;
        if (item["@removed"]) {
            changes.push({ kind: "deleted", providerEventId: item.id });
            continue;
        }
        const event = mapGraphEventToRemote(item);
        if (!event)
            continue;
        changes.push({ kind: "updated", event });
    }
    return changes;
}
function toGraphDateTime(date, allDay) {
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
export function toGraphEventPayload(event) {
    const payload = {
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
        payload.attendees = event.attendees.map((a) => ({
            emailAddress: { address: a.address, name: a.name ?? undefined },
            type: a.optional ? "optional" : "required",
        }));
    }
    return payload;
}
//# sourceMappingURL=graph-calendar.js.map