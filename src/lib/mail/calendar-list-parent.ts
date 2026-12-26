import { resolveEntityLinkDisplayLabel } from "@/lib/mail/entity-link-label";

export type CalendarListLink = {
  event_id?: string;
  entity_type: string;
  entity_id: string;
  entity_label?: string | null;
  created_at?: string;
};

export type CalendarListParent = {
  entity_type: string;
  entity_id: string;
  label: string;
};

function sortCalendarListLinks(links: CalendarListLink[]): CalendarListLink[] {
  return [...links].sort((a, b) => {
    if (!a.created_at && !b.created_at) return 0;
    if (!a.created_at) return 1;
    if (!b.created_at) return -1;
    return a.created_at.localeCompare(b.created_at);
  });
}

function linkToParent(link: CalendarListLink): CalendarListParent {
  return {
    entity_type: link.entity_type,
    entity_id: link.entity_id,
    label: resolveEntityLinkDisplayLabel({
      entityType: link.entity_type,
      entityId: link.entity_id,
      entityLabel: link.entity_label,
    }),
  };
}

export function pickCalendarListParent(links: CalendarListLink[]): CalendarListParent | null {
  if (links.length === 0) return null;

  const sorted = sortCalendarListLinks(links);
  const project = sorted.find((link) => link.entity_type === "project");
  return linkToParent(project ?? sorted[0]!);
}

export function attachCalendarListParents<T extends { id: string }>(
  events: T[],
  links: CalendarListLink[],
): Array<T & { listParent: CalendarListParent | null }> {
  const linksByEventId = new Map<string, CalendarListLink[]>();
  for (const link of links) {
    if (!link.event_id) continue;
    const list = linksByEventId.get(link.event_id) ?? [];
    list.push(link);
    linksByEventId.set(link.event_id, list);
  }

  return events.map((event) => ({
    ...event,
    listParent: pickCalendarListParent(linksByEventId.get(event.id) ?? []),
  }));
}
