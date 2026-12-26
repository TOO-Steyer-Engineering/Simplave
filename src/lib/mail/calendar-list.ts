export type MailCalendarKind = "mine" | "other" | "person" | "group" | "ics" | "local";

export type MailCalendarListItem = {
  id: string;
  account_id: string | null;
  name: string;
  color: string;
  kind: MailCalendarKind;
  owner_email: string | null;
  sync_error: string | null;
  is_default: boolean;
  visible: boolean;
};

export function isWritableCalendar(kind: MailCalendarKind): boolean {
  return kind === "mine" || kind === "local";
}
