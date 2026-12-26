export const CALENDAR_COLOR_PALETTE = [
  "#107C10",
  "#0078D4",
  "#CA5010",
  "#8764B8",
  "#C239B3",
  "#038387",
  "#E3008C",
  "#5C2D91",
] as const;

const CALENDAR_COLOR_NAME_KEYS: Record<string, string> = {
  "#107C10": "mail.calendar.colorGreen",
  "#0078D4": "mail.calendar.colorBlue",
  "#CA5010": "mail.calendar.colorOrange",
  "#8764B8": "mail.calendar.colorPurple",
  "#C239B3": "mail.calendar.colorMagenta",
  "#038387": "mail.calendar.colorTeal",
  "#E3008C": "mail.calendar.colorPink",
  "#5C2D91": "mail.calendar.colorDarkPurple",
};

export function calendarColorNameKey(color: string): string {
  return CALENDAR_COLOR_NAME_KEYS[color.toUpperCase()] ?? "mail.calendar.changeColor";
}

export function calendarColorForKey(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash + key.charCodeAt(i) * (i + 1)) % CALENDAR_COLOR_PALETTE.length;
  return CALENDAR_COLOR_PALETTE[hash] ?? CALENDAR_COLOR_PALETTE[0];
}

export function isCalendarColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}
