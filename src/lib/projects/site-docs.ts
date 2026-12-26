export const SITE_MEASURE_STATUSES = ["open", "in_progress", "blocked", "done"] as const;
export type SiteMeasureStatus = (typeof SITE_MEASURE_STATUSES)[number];

export const SITE_PRIORITIES = ["low", "normal", "high"] as const;
export type SitePriority = (typeof SITE_PRIORITIES)[number];

export const DEFAULT_SITE_LOG_CATEGORY_NAMES = [
  "Ereignis",
  "Behinderung",
  "Wichtig",
  "Fotonotiz",
  "Besprechung",
] as const;

export type SiteChronologyLine = {
  occurredAt: string;
  text: string;
};

export function draftFromChronology(lines: SiteChronologyLine[]): string {
  return lines
    .map((line) => {
      const time = line.occurredAt.slice(11, 16);
      const body = line.text.trim();
      if (!body) return "";
      return time ? `${time} ${body}` : body;
    })
    .filter(Boolean)
    .join("\n");
}

export function measureTitleFromEntry(text: string): string {
  const line = text
    .split("\n")
    .map((part) => part.trim())
    .find(Boolean);
  if (!line) return "Maßnahme";
  return line.length > 140 ? `${line.slice(0, 137)}…` : line;
}
