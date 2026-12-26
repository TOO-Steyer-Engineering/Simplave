import type { SiteLogAttendanceSelection } from "@/components/projects/site-log/SiteLogAttendancePicker";
import type { SiteLogAttendeeOption } from "@/lib/projects/site-log-attendee-options";

export type CalendarEventAttendeeRow = {
  address: string;
  name: string | null;
};

function selectionKey(userId: string | null, displayName: string): string {
  return userId ?? `ext:${displayName.trim().toLowerCase()}`;
}

export function mergeCalendarAttendeesIntoAttendance(
  eventAttendees: CalendarEventAttendeeRow[],
  options: SiteLogAttendeeOption[],
  currentUserId: string | null,
  existing: SiteLogAttendanceSelection[]
): SiteLogAttendanceSelection[] {
  const merged = new Map(existing.map((item) => [item.key, item]));

  const emailToOption = new Map<string, SiteLogAttendeeOption>();
  for (const option of options) {
    const email = option.email?.trim().toLowerCase();
    if (email) emailToOption.set(email, option);
  }

  for (const attendee of eventAttendees) {
    const address = attendee.address.trim().toLowerCase();
    if (!address) continue;

    const matched = emailToOption.get(address);
    if (matched) {
      const key = selectionKey(matched.userId, matched.displayName);
      if (!merged.has(key)) {
        merged.set(key, {
          key,
          userId: matched.userId,
          displayName: matched.displayName,
          isSelf: matched.userId === currentUserId,
        });
      }
      continue;
    }

    const displayName = attendee.name?.trim() || attendee.address;
    const key = selectionKey(null, displayName);
    if (!merged.has(key)) {
      merged.set(key, { key, userId: null, displayName });
    }
  }

  return [...merged.values()];
}
