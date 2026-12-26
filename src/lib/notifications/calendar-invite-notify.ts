const RESPONDED = new Set(["accepted", "declined", "organizer", "tentative"]);

function extractEmail(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const angled = trimmed.match(/<([^>]+)>/);
  return (angled?.[1] ?? trimmed).trim().toLowerCase() || null;
}

export function shouldNotifyCalendarInvite(input: {
  inserted: boolean;
  myResponse?: string | null;
  organizerAddress?: string | null;
  accountEmail?: string | null;
}): boolean {
  if (!input.inserted) return false;
  const response = (input.myResponse ?? "none").trim().toLowerCase() || "none";
  if (RESPONDED.has(response)) return false;
  const organizer = extractEmail(input.organizerAddress);
  const account = extractEmail(input.accountEmail);
  if (organizer && account && organizer === account) return false;
  return true;
}

export function calendarInviteCopy(subject: string | null | undefined): { title: string; body: string } {
  const label = subject?.trim() || "(kein Betreff)";
  return {
    title: "Neue Kalendereinladung",
    body: label,
  };
}

export function resolveCalendarNotifyPermissionUserIds(input: {
  calendarReadUserIds: string[];
  mailPermissionUserIds: string[];
}): string[] {
  return input.calendarReadUserIds.length > 0 ? input.calendarReadUserIds : input.mailPermissionUserIds;
}
