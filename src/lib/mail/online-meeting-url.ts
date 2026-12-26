export const PENDING_TEAMS_MEETING = "pending-teams";

/** Extrahiert eine Teams-/Meet-Join-URL aus HTML oder Klartext. */
export function extractOnlineMeetingUrl(
  ...sources: Array<string | null | undefined>
): string | null {
  for (const source of sources) {
    if (!source) continue;
    const match = source.match(
      /https:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^\s"'<>\\]+/i,
    );
    if (match?.[0]) {
      return match[0].replace(/&amp;/g, "&");
    }
  }
  return null;
}

export function isUsableOnlineMeetingUrl(value: string | null | undefined): boolean {
  const url = value?.trim() ?? "";
  if (!url || url === PENDING_TEAMS_MEETING) return false;
  return /^https:\/\//i.test(url);
}

export type OnlineMeetingKind = "teams" | "zoom" | "meet" | "webex";

const ONLINE_MEETING_COPY: Record<OnlineMeetingKind, { providerKey: string; joinKey: string }> = {
  teams: { providerKey: "mail.calendar.providerTeams", joinKey: "mail.calendar.joinTeams" },
  zoom: { providerKey: "mail.calendar.providerZoom", joinKey: "mail.calendar.joinZoom" },
  meet: { providerKey: "mail.calendar.providerMeet", joinKey: "mail.calendar.joinMeet" },
  webex: { providerKey: "mail.calendar.providerWebex", joinKey: "mail.calendar.joinWebex" },
};

function meetingHostname(value: string): string | null {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function hostIs(host: string, root: string): boolean {
  return host === root || host.endsWith(`.${root}`);
}

export function detectOnlineMeetingKind(value: string | null | undefined): OnlineMeetingKind | null {
  const url = value?.trim() ?? "";
  if (!isUsableOnlineMeetingUrl(url)) return null;
  const host = meetingHostname(url);
  if (!host) return null;
  if (
    hostIs(host, "teams.microsoft.com") ||
    hostIs(host, "teams.live.com") ||
    hostIs(host, "teams.cloud.microsoft")
  ) {
    return "teams";
  }
  if (hostIs(host, "zoom.us") || hostIs(host, "zoom.com") || hostIs(host, "zoomgov.com")) return "zoom";
  if (host === "meet.google.com") return "meet";
  if (hostIs(host, "webex.com")) return "webex";
  return null;
}

/** Anzeigename-Schlüssel bzw. Join-Text; unbekannte https-Links bleiben ohne Anbieter. */
export function onlineMeetingCopy(value: string | null | undefined): {
  kind: OnlineMeetingKind | null;
  providerKey: string | null;
  joinKey: string;
} {
  const kind = detectOnlineMeetingKind(value);
  if (!kind) return { kind: null, providerKey: null, joinKey: "mail.calendar.join" };
  return { kind, ...ONLINE_MEETING_COPY[kind] };
}

/** Host ohne www, für Links ohne erkannten Anbieter. */
export function onlineMeetingDisplayHost(value: string | null | undefined): string | null {
  const url = value?.trim() ?? "";
  if (!isUsableOnlineMeetingUrl(url)) return null;
  const host = meetingHostname(url);
  if (!host) return null;
  return host.replace(/^www\./, "");
}

export function resolveStoredOnlineMeetingUrl(input: {
  isOnlineMeeting: boolean;
  meetingUrl?: string | null;
}): string | null {
  const meetingUrl = input.meetingUrl?.trim() ?? "";
  if (isUsableOnlineMeetingUrl(meetingUrl)) return meetingUrl;
  if (input.isOnlineMeeting) return PENDING_TEAMS_MEETING;
  return null;
}

export function onlineMeetingBodyHtml(url: string, label: string): string {
  const href = encodeURI(url).replace(/"/g, "%22");
  const text = label
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<p><a href="${href}">${text}</a></p>`;
}
