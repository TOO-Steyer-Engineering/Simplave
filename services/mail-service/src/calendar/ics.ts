import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type IcsEvent = {
  uid: string;
  summary: string;
  location: string | null;
  description: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  allDay: boolean;
};

function unfold(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
}

function parseIcsDate(value: string, allDay: boolean): Date | null {
  const raw = value.trim();
  if (!raw) return null;
  if (allDay || /^\d{8}$/.test(raw)) {
    const y = Number(raw.slice(0, 4));
    const m = Number(raw.slice(4, 6));
    const d = Number(raw.slice(6, 8));
    if (!y || !m || !d) return null;
    return new Date(Date.UTC(y, m - 1, d));
  }
  const match = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!match) return null;
  const [, y, mo, d, hh, mm, ss, zulu] = match;
  if (zulu) {
    return new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mm), Number(ss)));
  }
  return new Date(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mm), Number(ss));
}

function prop(block: string, name: string): { params: string; value: string } | null {
  const line = block
    .split("\n")
    .find((row) => row.toUpperCase().startsWith(`${name};`) || row.toUpperCase().startsWith(`${name}:`));
  if (!line) return null;
  const splitAt = line.indexOf(":");
  if (splitAt < 0) return null;
  return { params: line.slice(0, splitAt), value: line.slice(splitAt + 1).trim() };
}

export function parseIcsEvents(source: string): IcsEvent[] {
  const text = unfold(source);
  const events: IcsEvent[] = [];
  for (const raw of text.split(/BEGIN:VEVENT/i).slice(1)) {
    const block = raw.split(/END:VEVENT/i)[0] ?? "";
    const start = prop(block, "DTSTART");
    const end = prop(block, "DTEND");
    const uid = prop(block, "UID")?.value || start?.value || "";
    if (!uid || !start) continue;
    const allDay = /VALUE=DATE/i.test(start.params) && !/VALUE=DATE-TIME/i.test(start.params);
    const startsAt = parseIcsDate(start.value, allDay);
    let endsAt = end ? parseIcsDate(end.value, allDay || /VALUE=DATE/i.test(end.params)) : null;
    if (startsAt && !endsAt) endsAt = new Date(startsAt.getTime() + (allDay ? 86_400_000 : 3_600_000));
    events.push({
      uid,
      summary: prop(block, "SUMMARY")?.value || "",
      location: prop(block, "LOCATION")?.value || null,
      description: prop(block, "DESCRIPTION")?.value || null,
      startsAt,
      endsAt,
      allDay,
    });
  }
  return events;
}

function ipv4Blocked(host: string): boolean {
  const parts = host.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export function isBlockedCalendarHost(host: string): boolean {
  const bare = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!bare || bare === "localhost" || bare.endsWith(".localhost") || bare.endsWith(".local")) return true;
  if (isIP(bare) === 4) return ipv4Blocked(bare);
  if (isIP(bare) === 6) {
    if (bare === "::1" || bare === "::" || bare.startsWith("fe80:") || bare.startsWith("fc") || bare.startsWith("fd")) {
      return true;
    }
  }
  return false;
}

export async function assertPublicCalendarUrl(raw: string): Promise<URL> {
  const url = new URL(raw.trim());
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("invalid_url");
  if (url.username || url.password) throw new Error("invalid_url");
  if (isBlockedCalendarHost(url.hostname)) throw new Error("blocked_url");
  if (!isIP(url.hostname.replace(/^\[|\]$/g, ""))) {
    const records = await lookup(url.hostname, { all: true });
    if (records.length === 0 || records.some((record) => isBlockedCalendarHost(record.address))) {
      throw new Error("blocked_url");
    }
  }
  return url;
}

export async function fetchPublicIcs(rawUrl: string): Promise<string> {
  const url = await assertPublicCalendarUrl(rawUrl);
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location) throw new Error("invalid_url");
    const next = await assertPublicCalendarUrl(new URL(location, url).toString());
    const followed = await fetch(next, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
    if (!followed.ok) throw new Error(`ics_http_${followed.status}`);
    return followed.text();
  }
  if (!response.ok) throw new Error(`ics_http_${response.status}`);
  return response.text();
}
