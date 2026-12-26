import { Routes } from "@/lib/routes";

export function calendarEventShareHref(origin: string, eventId: string): string {
  return `${origin.replace(/\/$/, "")}${Routes.mail.event(eventId)}`;
}

export function focusDateFromEventStart(iso: string): Date {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
