/** Entity-Typen fuer notes.note_links (inkl. Mail). */

import { Routes } from "@/lib/routes";

export const NOTE_LINK_ENTITY_TYPES = [
  "invoice",
  "offer",
  "order",
  "project",
  "employee",
  "vendor",
  "customer",
  "legal_entity",
  "site",
  "mail_message",
  "site_log",
  "task",
  "work_collection",
] as const;

export type NoteLinkEntityType = (typeof NOTE_LINK_ENTITY_TYPES)[number];

/**
 * Reihenfolge im Bezug-Typ-Dropdown. `work_collection` fehlt bewusst: die
 * Verknuepfung entsteht aus dem Sammlungs-Hub, nicht ueber das Dropdown.
 */
export const NOTE_LINK_ENTITY_TYPES_SELECT_ORDER: NoteLinkEntityType[] =
  NOTE_LINK_ENTITY_TYPES.filter((type) => type !== "work_collection");

export function isNoteLinkEntityType(value: string): value is NoteLinkEntityType {
  return (NOTE_LINK_ENTITY_TYPES as readonly string[]).includes(value);
}

/** i18n-Key unter notes.links.types.* */
export function noteLinkTypeLabelKey(type: NoteLinkEntityType): string {
  return `notes.links.types.${type}`;
}

/** App-Route zum Ziel (best effort). */
export function noteLinkHref(type: NoteLinkEntityType, entityId: string): string {
  switch (type) {
    case "project":
      return `${Routes.projects.root}/${entityId}`;
    case "offer":
      return `${Routes.finance.offers}/${entityId}`;
    case "order":
      return `${Routes.finance.orders}/${entityId}`;
    case "invoice":
      return Routes.finance.invoice(entityId);
    case "customer":
      return Routes.finance.customer(entityId);
    case "vendor":
      return Routes.finance.vendor(entityId);
    case "employee":
      return Routes.hr.employee(entityId);
    case "legal_entity":
      return Routes.company.legalEntities;
    case "site":
      return Routes.company.locations;
    case "mail_message":
      return `${Routes.mail.root}?message=${encodeURIComponent(entityId)}`;
    case "site_log":
      return `${Routes.projects.siteLogs}?project=${encodeURIComponent(entityId)}`;
    case "task":
      return Routes.tasks.task(entityId);
    case "work_collection":
      return Routes.collections.collection(entityId);
    default:
      return Routes.notes.root;
  }
}
