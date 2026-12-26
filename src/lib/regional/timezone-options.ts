export type CuratedTimezone = {
  id: string;
  city: string;
  countryCode: string;
};

export const CURATED_TIMEZONES: readonly CuratedTimezone[] = [
  { id: "Etc/GMT+12", city: "Baker Island", countryCode: "UM" },
  { id: "Pacific/Pago_Pago", city: "Pago Pago", countryCode: "AS" },
  { id: "Pacific/Honolulu", city: "Honolulu", countryCode: "US" },
  { id: "America/Anchorage", city: "Anchorage", countryCode: "US" },
  { id: "America/Los_Angeles", city: "Los Angeles", countryCode: "US" },
  { id: "America/Denver", city: "Denver", countryCode: "US" },
  { id: "America/Chicago", city: "Chicago", countryCode: "US" },
  { id: "America/New_York", city: "New York", countryCode: "US" },
  { id: "America/Santiago", city: "Santiago", countryCode: "CL" },
  { id: "America/Sao_Paulo", city: "Sao Paulo", countryCode: "BR" },
  { id: "America/Noronha", city: "Fernando de Noronha", countryCode: "BR" },
  { id: "Atlantic/Azores", city: "Azores", countryCode: "PT" },
  { id: "Europe/London", city: "London", countryCode: "GB" },
  { id: "Europe/Berlin", city: "Berlin", countryCode: "DE" },
  { id: "Europe/Athens", city: "Athens", countryCode: "GR" },
  { id: "Europe/Moscow", city: "Moscow", countryCode: "RU" },
  { id: "Asia/Dubai", city: "Dubai", countryCode: "AE" },
  { id: "Asia/Almaty", city: "Almaty", countryCode: "KZ" },
  { id: "Asia/Kolkata", city: "Kolkata", countryCode: "IN" },
  { id: "Asia/Dhaka", city: "Dhaka", countryCode: "BD" },
  { id: "Asia/Bangkok", city: "Bangkok", countryCode: "TH" },
  { id: "Asia/Shanghai", city: "Shanghai", countryCode: "CN" },
  { id: "Asia/Tokyo", city: "Tokyo", countryCode: "JP" },
  { id: "Australia/Sydney", city: "Sydney", countryCode: "AU" },
  { id: "Pacific/Noumea", city: "Noumea", countryCode: "NC" },
  { id: "Pacific/Auckland", city: "Auckland", countryCode: "NZ" },
];

export function getTimezoneOffsetMinutes(timeZone: string, at: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(at);
  const raw = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const match = raw.match(/(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? "0"));
}

export function formatUtcOffsetLabel(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, "0");
  const mins = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${hours}:${mins}`;
}

function regionDisplayName(countryCode: string, locale: string): string | null {
  try {
    const name = new Intl.DisplayNames([locale], { type: "region" }).of(countryCode);
    return name ?? null;
  } catch {
    return null;
  }
}

function cityFromIana(id: string): string {
  const leaf = id.split("/").pop() ?? id;
  return leaf.replace(/_/g, " ");
}

export function formatTimezoneOptionLabel(
  id: string,
  city: string,
  countryCode: string | null,
  locale: string,
  at: Date = new Date(),
): string {
  const offset = formatUtcOffsetLabel(getTimezoneOffsetMinutes(id, at));
  const country = countryCode ? regionDisplayName(countryCode, locale) : null;
  if (country) return `(${offset}) ${city}, ${country}`;
  return `(${offset}) ${city}`;
}

export function listTimezoneSelectOptions(
  currentId: string,
  locale: string,
  at: Date = new Date(),
): Array<{ id: string; label: string }> {
  const curated = [...CURATED_TIMEZONES]
    .map((zone) => ({
      id: zone.id,
      label: formatTimezoneOptionLabel(zone.id, zone.city, zone.countryCode, locale, at),
      offset: getTimezoneOffsetMinutes(zone.id, at),
    }))
    .sort((a, b) => a.offset - b.offset || a.id.localeCompare(b.id))
    .map(({ id, label }) => ({ id, label }));

  const current = currentId.trim();
  if (!current || curated.some((row) => row.id === current)) {
    return curated;
  }

  return [
    {
      id: current,
      label: formatTimezoneOptionLabel(current, cityFromIana(current), null, locale, at),
    },
    ...curated,
  ];
}
