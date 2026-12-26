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
  const [, y, m, d, hh, mm, ss, zulu] = match;
  if (zulu) {
    return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)));
  }
  return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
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
  const blocks = text.split(/BEGIN:VEVENT/i).slice(1);
  for (const raw of blocks) {
    const block = raw.split(/END:VEVENT/i)[0] ?? "";
    const start = prop(block, "DTSTART");
    const end = prop(block, "DTEND");
    const uid = prop(block, "UID")?.value || start?.value || "";
    if (!uid || !start) continue;
    const allDay = /VALUE=DATE/i.test(start.params) && !/VALUE=DATE-TIME/i.test(start.params);
    const startsAt = parseIcsDate(start.value, allDay);
    let endsAt = end ? parseIcsDate(end.value, allDay || /VALUE=DATE/i.test(end.params)) : null;
    if (startsAt && !endsAt) {
      endsAt = new Date(startsAt.getTime() + (allDay ? 86_400_000 : 3_600_000));
    }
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
